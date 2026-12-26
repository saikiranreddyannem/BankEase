package com.bankease;

import java.util.*;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;

interface Accounts extends JpaRepository<Account,Long> {
    List<Account> findByCustomerIdOrderByAccountId(long customerId);
    Optional<Account> findByAccountNumber(String accountNumber);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Account a where a.accountId = ?1")
    Optional<Account> locked(long id);
}
