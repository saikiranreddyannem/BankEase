package com.bankease;

import java.util.Map;
import org.springframework.dao.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.http.converter.HttpMessageNotReadableException;

@RestControllerAdvice
class Errors {
    @ExceptionHandler(IllegalArgumentException.class) @ResponseStatus(org.springframework.http.HttpStatus.BAD_REQUEST)
    Map<String,String> invalid(IllegalArgumentException ex) { return Map.of("message",ex.getMessage()); }

    @ExceptionHandler({MethodArgumentNotValidException.class,HttpMessageNotReadableException.class})
    @ResponseStatus(org.springframework.http.HttpStatus.BAD_REQUEST)
    Map<String,String> format() {return Map.of("message","Check required fields, dates and input formats.");}

    @ExceptionHandler(DataIntegrityViolationException.class) @ResponseStatus(org.springframework.http.HttpStatus.CONFLICT)
    Map<String,String> duplicate() {return Map.of("message","Conflict. Check email, phone or duplicate payment reference.");}

    @ExceptionHandler(ConcurrencyFailureException.class) @ResponseStatus(org.springframework.http.HttpStatus.CONFLICT)
    Map<String,String> retry() {return Map.of("message","Account busy. Retry with the same payment reference.");}
}
