package com.bankease;

import java.security.Principal;
import java.util.*;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import static com.bankease.BankService.require;

@RestController
@RequestMapping("/api")
class BankController {
    private final Accounts accounts;
    private final BankService bank;
    private final JdbcTemplate db;
    BankController(Accounts accounts,BankService bank,JdbcTemplate db){
        this.accounts=accounts;
        this.bank=bank;
        this.db=db;
    }
    @GetMapping("/accounts") List<Account> list(Principal p){
        return accounts.findByCustomerIdOrderByAccountId(bank.owner(p.getName()));
    }
    record Open(String type){}
    @PostMapping("/accounts") Account create(Principal p,@RequestBody Open open){
        return bank.create(bank.owner(p.getName()),open.type());
    }
    @PostMapping("/payments")
    BankService.Receipt pay(Principal p,@Valid @RequestBody BankService.Payment body){
        return bank.pay(p.getName(),body);
    }
    @GetMapping("/accounts/{id}/entries")
    List<Map<String,Object>> history(Principal p,@PathVariable long id){
        long owner=bank.owner(p.getName());
        require(accounts.findById(id).filter(a->a.customerId==owner).isPresent(),"Account unavailable.");
        return db.queryForList("""
            SELECT t.reference,t.kind,t.created_at,l.direction,CAST(l.amount AS CHAR) AS amount,
            CAST(l.balance_after AS CHAR) AS balance_after, a.account_number AS counterparty
            FROM ledger_entries l JOIN transfers t USING(transfer_id)
            LEFT JOIN accounts a ON a.account_id=IF(l.direction='DEBIT',t.destination_id,t.source_id)
            WHERE l.account_id=? ORDER BY l.entry_id DESC
            """,id);
    }
    @GetMapping("/admin/overview")
    Map<String,Object> overview(){
        return Map.of("customers",db.queryForList("""
            SELECT c.customer_id,CONCAT(c.first_name,' ',c.last_name) AS name,u.email,
            a.account_id,a.account_number,a.account_type,a.account_status,CAST(a.balance AS CHAR) AS balance
            FROM customers c JOIN users u USING(user_id) JOIN accounts a USING(customer_id)
            ORDER BY a.account_id DESC
            """),"payments",db.queryForList("""
            SELECT t.reference,t.kind,CAST(t.amount AS CHAR) AS amount,t.created_at,
            s.account_number AS sender,d.account_number AS recipient
            FROM transfers t LEFT JOIN accounts s ON t.source_id=s.account_id
            LEFT JOIN accounts d ON t.destination_id=d.account_id ORDER BY t.transfer_id DESC
            """),"audit",db.queryForList("""
            SELECT l.audit_id,l.created_at,l.previous_status,l.new_status,u.email,a.account_number
            FROM audit_logs l JOIN users u ON u.user_id=l.actor_id JOIN accounts a USING(account_id)
            ORDER BY audit_id DESC
            """));
    }
    record Status(String status){}
    @PatchMapping("/admin/accounts/{id}")
    void change(Principal p,@PathVariable long id,@RequestBody Status body){
        require(body.status()!=null,"Select an account status.");
        bank.changeStatus(p.getName(),id,body.status());
    }
}
