package com.bankease;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import java.math.BigDecimal;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.jdbc.core.JdbcTemplate;

class BankServiceTest {
    final Accounts accounts=mock(Accounts.class);
    final JdbcTemplate db=mock(JdbcTemplate.class);
    final BankService service=new BankService(accounts,db);
    final Account account=new Account(1L,"100000000001","SAVINGS");

    @BeforeEach void setup(){
        when(db.queryForObject(startsWith("SELECT customer_id"),eq(Long.class),eq("test"))).thenReturn(1L);
        when(db.queryForObject(startsWith("SELECT user_id"),eq(Long.class),eq("test"))).thenReturn(2L);
        when(accounts.locked(10L)).thenReturn(Optional.of(account));
    }
    @Test void invalidAccountType(){
        assertThrows(IllegalArgumentException.class,()->service.create(1,"INVALID"));
        verifyNoInteractions(accounts);
    }
    @Test void noOverdraft(){
        account.balance=new BigDecimal("5.00");
        var payment=new BankService.Payment(10L,"WITHDRAWAL","5.01",null,UUID.randomUUID());
        assertEquals("Insufficient funds.",assertThrows(IllegalArgumentException.class,()->service.pay("test",payment)).getMessage());
        assertEquals(new BigDecimal("5.00"),account.balance);
    }
    @Test void closedIsTerminal(){
        account.accountStatus="CLOSED";
        assertThrows(IllegalArgumentException.class,()->service.changeStatus("test",10L,"ACTIVE"));
    }
    @Test void rejectSelfTransfer(){
        var payment=new BankService.Payment(10L,"TRANSFER","1","100000000001",UUID.randomUUID());
        when(db.query(startsWith("SELECT account_id"),org.mockito.ArgumentMatchers.<org.springframework.jdbc.core.RowMapper<Long>>any(),eq("100000000001"))).thenReturn(List.of(10L));
        assertEquals("Choose a different account.",assertThrows(IllegalArgumentException.class,()->service.pay("test",payment)).getMessage());
    }
}
