package com.bankease;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.util.*;
import jakarta.validation.constraints.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service
class BankService {
    private final Accounts accounts;
    private final JdbcTemplate db;
    private final SecureRandom random=new SecureRandom();
    BankService(Accounts accounts, JdbcTemplate db) {
        this.accounts=accounts;
        this.db=db;
    }
    static void require(boolean ok, String message) {
        if(!ok) throw new IllegalArgumentException(message);
    }

    long owner(String email) {
        return db.queryForObject("SELECT customer_id FROM customers JOIN users USING(user_id) WHERE email=?",Long.class,email);
    }
    long user(String email) {
        return db.queryForObject("SELECT user_id FROM users WHERE email=?",Long.class,email);
    }

    @Transactional
    public Account create(long id,String type) {
        require("SAVINGS".equals(type)||"CURRENT".equals(type),"Select an account type.");
        String number=Long.toString(random.nextLong(100000000000L,1000000000000L));
        return accounts.save(new Account(id,number,type));
    }

    record Payment(@Positive long accountId,
                   @NotNull @Pattern(regexp="DEPOSIT|WITHDRAWAL|TRANSFER") String kind,
                   @NotNull @Pattern(regexp="[0-9]{1,12}([.][0-9]{1,2})?") String amount,
                   String recipient, @NotNull UUID requestKey) {}
    record Receipt(String reference, boolean replay) {}

    private Account lock(long id) {
        return accounts.locked(id).orElseThrow(()->new IllegalArgumentException("Account unavailable."));
    }

    @Transactional(isolation=Isolation.READ_COMMITTED)
    public Receipt pay(String email, Payment p) {
        long customer=owner(email), actor=user(email);
        var amount=new BigDecimal(p.amount()).setScale(2);
        require(amount.signum()>0,"Amount must be greater than zero.");
        boolean sending=p.kind().equals("TRANSFER"), deposit=p.kind().equals("DEPOSIT");
        long id=p.accountId(), other=id;
        if (sending) {
            require(p.recipient()!=null&&p.recipient().matches("[0-9]{12}"),"Enter a 12-digit destination account.");
            // Read just the ID so no stale balance is cached before acquiring locks.
            other=db.query("SELECT account_id FROM accounts WHERE account_number=?",
                    (r,i)->r.getLong(1),p.recipient()).stream().findFirst()
                    .orElseThrow(()->new IllegalArgumentException("Destination account not found."));
            require(other!=id,"Choose a different account.");
        }
        // Always lock the lower ID first, including transfers in the opposite direction.
        Account low=lock(Math.min(id,other));
        Account high=id==other?low:lock(Math.max(id,other));
        Account mine=id<=other?low:high;
        Account destination=id<=other?high:low;
        require(mine.customerId==customer,"Account unavailable.");
        Long from=deposit?null:id, to=sending||deposit?Long.valueOf(other):null;
        var previous=db.queryForList("SELECT * FROM transfers WHERE requested_by=? AND request_key=?",actor,p.requestKey().toString());
        if(!previous.isEmpty()){
            var row=previous.get(0);
            require(Objects.equals(row.get("source_id"),from)&&Objects.equals(row.get("destination_id"),to)
              && amount.equals(row.get("amount")),"Payment reference already used for another operation.");
            return new Receipt(row.get("reference").toString(),true);
        }
        require("ACTIVE".equals(mine.accountStatus)&&"ACTIVE".equals(destination.accountStatus),"Both accounts must be active.");
        if(!deposit)require(mine.balance.compareTo(amount)>=0,"Insufficient funds.");
        if(to!=null)require(destination.balance.add(amount).precision()<=19,"Balance limit exceeded.");
        String ref=UUID.randomUUID().toString();
        db.update("""
            INSERT INTO transfers(reference,requested_by,request_key,kind,source_id,destination_id,amount)
            VALUES (?,?,?,?,?,?,?)
            """,ref,actor,p.requestKey().toString(),p.kind(),from,to,amount);
        long transfer=db.queryForObject("SELECT transfer_id FROM transfers WHERE reference=?",Long.class,ref);
        if(from!=null)post(transfer,mine,amount,false);
        if(to!=null)post(transfer,destination,amount,true);
        return new Receipt(ref,false);
    }

    private void post(long transfer,Account account,BigDecimal amount,boolean credit){
        account.balance=credit?account.balance.add(amount):account.balance.subtract(amount);
        db.update("INSERT INTO ledger_entries(transfer_id,account_id,direction,amount,balance_after) VALUES(?,?,?,?,?)",
            transfer,account.accountId,credit?"CREDIT":"DEBIT",amount,account.balance);
    }

    @Transactional
    public void changeStatus(String email,long id,String status){
        require(List.of("ACTIVE","FROZEN","INACTIVE","CLOSED").contains(status),"Invalid status.");
        Account a=lock(id);
        require(!a.accountStatus.equals("CLOSED"),"Closed accounts cannot be reopened.");
        require(!status.equals("CLOSED")||a.balance.signum()==0,"Empty the account before closing.");
        if(status.equals(a.accountStatus))return;
        db.update("INSERT INTO audit_logs(actor_id,account_id,previous_status,new_status) VALUES(?,?,?,?)",
                user(email),id,a.accountStatus,status);
        a.accountStatus=status;
    }
}
