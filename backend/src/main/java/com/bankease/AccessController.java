package com.bankease;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.*;
import java.security.Principal;
import org.springframework.web.bind.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import static com.bankease.BankService.require;

@RestController
@RequestMapping("/api")
class AccessController {
    private final JdbcTemplate db;
    private final PasswordEncoder encoder;
    private final BankService bank;
    AccessController(JdbcTemplate db,PasswordEncoder encoder,BankService bank){
        this.db=db;
        this.encoder=encoder;
        this.bank=bank;
    }

    @GetMapping("/csrf") CsrfToken token(CsrfToken token){return token;}
    @GetMapping("/session") Map<String,Object> session(Principal p) {
        if(p==null)return Map.of();
        return db.queryForMap("""
          SELECT u.email,u.role,c.first_name,c.last_name,c.phone_number,c.address,c.city,c.state,c.postal_code
          FROM users u LEFT JOIN customers c USING(user_id) WHERE u.email=?
          """,p.getName());
    }

    record Profile(@NotBlank @Size(max=50) String first_name,
        @NotBlank @Size(max=50) String last_name,
        @NotNull @Pattern(regexp="[0-9]{10,15}") String phone_number,
        @NotBlank @Size(max=255) String address,
        @NotBlank @Size(max=100) String city,
        @NotBlank @Size(max=100) String state,
        @NotNull @Pattern(regexp="[0-9]{6}") String postal_code){}
    record Registration(@NotBlank @Email @Size(max=255) String email,
        @NotNull @Size(min=10,max=72) String password,
        @NotNull @Past LocalDate dob, @NotNull @Valid Profile profile){}
    private String hash(String value){
        require(!value.isBlank()&&value.getBytes(java.nio.charset.StandardCharsets.UTF_8).length<=72,"Choose a password with at most 72 UTF-8 bytes.");
        return encoder.encode(value);
    }

    @PostMapping("/register") @Transactional
    public void register(@RequestBody @Valid Registration body) {
        String email=body.email().toLowerCase(Locale.ROOT);
        require(!email.equals("admin@bankease.test"),"Reserved email.");
        db.update("INSERT INTO users(email,password_hash) VALUES(?,?)",email,hash(body.password()));
        Profile c=body.profile();
        db.update("""
            INSERT INTO customers(user_id,first_name,last_name,phone_number,date_of_birth,address,city,state,postal_code)
            VALUES (?,?,?,?,?,?,?,?,?)
            """,bank.user(email),c.first_name(),c.last_name(),c.phone_number(),body.dob(),c.address(),c.city(),c.state(),c.postal_code());
        bank.create(bank.owner(email),"SAVINGS");
    }
    @PutMapping("/profile")
    void update(Principal p,@RequestBody @Valid Profile c){
        db.update("""
            UPDATE customers SET first_name=?,last_name=?,phone_number=?,address=?,city=?,state=?,postal_code=?
            WHERE customer_id=?
            """,c.first_name(),c.last_name(),c.phone_number(),c.address(),c.city(),c.state(),c.postal_code(),bank.owner(p.getName()));
    }
    record Password(@NotBlank String current,@NotNull @Size(min=10,max=72) String replacement){}
    @PutMapping("/password")
    void password(Principal p,@Valid @RequestBody Password body,HttpServletRequest request){
        String previous=db.queryForObject("SELECT password_hash FROM users WHERE email=?",String.class,p.getName());
        require(encoder.matches(body.current(),previous),"Current password is incorrect.");
        require(db.update("UPDATE users SET password_hash=? WHERE email=? AND password_hash=?",hash(body.replacement()),p.getName(),previous)==1,"Please sign in again.");
        request.getSession().invalidate();
    }
}
