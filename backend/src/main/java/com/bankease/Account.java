package com.bankease;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name="accounts")
public class Account {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY)
    public Long accountId;
    public Long customerId;
    public String accountNumber;
    @Column(columnDefinition="enum") public String accountType;
    @Column(columnDefinition="enum") public String accountStatus;
    @Column(precision=19,scale=2)
    @com.fasterxml.jackson.databind.annotation.JsonSerialize(using=com.fasterxml.jackson.databind.ser.std.ToStringSerializer.class)
    public BigDecimal balance;
    @Version public Long version;

    protected Account() {}
    Account(long owner,String number,String type) {
        customerId=owner;
        accountNumber=number;
        accountType=type;
        accountStatus="ACTIVE";
        balance=new BigDecimal("0.00");
    }
}
