package com.bankease;

import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class SecurityConfig {
    @Bean PasswordEncoder passwords() { return new BCryptPasswordEncoder(11); }

    @Bean UserDetailsService users(JdbcTemplate db) {
        return email -> db.query("SELECT * FROM users WHERE email=?", (r,i) ->
            User.withUsername(r.getString("email")).password(r.getString("password_hash"))
                .roles(r.getString("role")).disabled(!r.getBoolean("is_active")).build(),
            email.trim()).stream().findFirst().orElseThrow(()->new UsernameNotFoundException("Invalid login"));
    }

    @Bean SecurityFilterChain security(HttpSecurity http) throws Exception {
        return http.authorizeHttpRequests(a->a
            .requestMatchers("/api/csrf","/api/register","/api/session").permitAll()
            .requestMatchers("/api/admin/**").hasRole("ADMIN")
            .requestMatchers("/api/password").authenticated()
            .requestMatchers("/api/**").hasRole("CUSTOMER")
            .anyRequest().permitAll())
            .exceptionHandling(e->e.authenticationEntryPoint((req,res,ex)->res.sendError(401)))
            .formLogin(f->f.loginProcessingUrl("/api/login").usernameParameter("email")
                .successHandler((req,res,a)->res.setStatus(204))
                .failureHandler((req,res,e)->res.setStatus(401)).permitAll())
            .logout(l->l.logoutUrl("/api/logout").logoutSuccessHandler((req,res,a)->res.setStatus(204)))
            .build();
    }
}
