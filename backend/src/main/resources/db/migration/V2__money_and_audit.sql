CREATE TABLE transfers (
    transfer_id BIGINT PRIMARY KEY AUTO_INCREMENT,
    reference CHAR(36) NOT NULL UNIQUE,
    requested_by BIGINT NOT NULL,
    request_key CHAR(36) NOT NULL,
    kind ENUM('DEPOSIT','WITHDRAWAL','TRANSFER') NOT NULL,
    source_id BIGINT,
    destination_id BIGINT,
    amount DECIMAL(19,2) NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    UNIQUE(requested_by,request_key),
    FOREIGN KEY(requested_by) REFERENCES users(user_id),
    FOREIGN KEY(source_id) REFERENCES accounts(account_id),
    FOREIGN KEY(destination_id) REFERENCES accounts(account_id),
    CHECK(amount > 0),
    CHECK((kind='TRANSFER' AND source_id IS NOT NULL AND destination_id IS NOT NULL AND source_id<>destination_id)
       OR (kind='DEPOSIT' AND source_id IS NULL AND destination_id IS NOT NULL)
       OR (kind='WITHDRAWAL' AND destination_id IS NULL AND source_id IS NOT NULL))
) ENGINE=InnoDB;

CREATE TABLE ledger_entries (
    entry_id BIGINT PRIMARY KEY AUTO_INCREMENT,
    transfer_id BIGINT NOT NULL,
    account_id BIGINT NOT NULL,
    direction ENUM('DEBIT','CREDIT') NOT NULL,
    amount DECIMAL(19,2) NOT NULL,
    balance_after DECIMAL(19,2) NOT NULL,
    FOREIGN KEY(transfer_id) REFERENCES transfers(transfer_id),
    FOREIGN KEY(account_id) REFERENCES accounts(account_id),
    UNIQUE(transfer_id,account_id),
    INDEX account_history(account_id, entry_id),
    CHECK(amount>0 AND balance_after>=0)
) ENGINE=InnoDB;

CREATE TABLE audit_logs (
    audit_id BIGINT PRIMARY KEY AUTO_INCREMENT,
    actor_id BIGINT NOT NULL,
    account_id BIGINT NOT NULL,
    previous_status VARCHAR(16) NOT NULL,
    new_status VARCHAR(16) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(actor_id) REFERENCES users(user_id),
    FOREIGN KEY(account_id) REFERENCES accounts(account_id)
) ENGINE=InnoDB;
