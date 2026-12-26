package com.bankease;

import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import java.util.TimeZone;

@SpringBootApplication
public class BankEaseApplication {
    public static void main(String[] args) {
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
        SpringApplication.run(BankEaseApplication.class,args);
    }

    // Never promote a registered user, even if their email matches the bootstrap address.
    @Bean ApplicationRunner bootstrap(JdbcTemplate db, PasswordEncoder encoder) {
        return args -> {
            String password = System.getenv("ADMIN_PASSWORD");
            if (password != null && password.length() >= 12 &&
                    db.queryForObject("SELECT COUNT(*) FROM users WHERE email='admin@bankease.test'",Integer.class)==0)
                db.update("INSERT INTO users(email,password_hash,role) VALUES (?,?, 'ADMIN')",
                        "admin@bankease.test",encoder.encode(password));
        };
    }
}
