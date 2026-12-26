use bankease_db;
show tables;

CREATE TABLE accounts (

    account_id BIGINT PRIMARY KEY AUTO_INCREMENT,

    customer_id BIGINT NOT NULL,

    account_number VARCHAR(20) NOT NULL UNIQUE,

    account_type ENUM('SAVINGS', 'CURRENT')
        NOT NULL,

    balance DECIMAL(19,2) NOT NULL
        DEFAULT 0.00,

    account_status ENUM(
        'ACTIVE',
        'INACTIVE',
        'FROZEN',
        'CLOSED'
    ) NOT NULL DEFAULT 'ACTIVE',

    version BIGINT NOT NULL DEFAULT 0,

    created_at DATETIME NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    updated_at DATETIME NOT NULL
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_account_customer
        FOREIGN KEY (customer_id)
        REFERENCES customers(customer_id)
        ON DELETE RESTRICT,

    CONSTRAINT chk_account_balance
        CHECK (balance >= 0),

    CONSTRAINT chk_account_version
        CHECK (version >= 0)

) ENGINE = InnoDB;

show tables;
describe accounts;

