package com.campusconnect.util;

import java.time.Instant;

/** Every REST endpoint answers with this envelope so the front end has one shape to handle. */
public record ApiResponse<T>(boolean success, String message, T data, Instant timestamp) {

    public static <T> ApiResponse<T> ok(T data) {
        return new ApiResponse<>(true, "OK", data, Instant.now());
    }

    public static <T> ApiResponse<T> ok(String message, T data) {
        return new ApiResponse<>(true, message, data, Instant.now());
    }

    public static ApiResponse<Void> message(String message) {
        return new ApiResponse<>(true, message, null, Instant.now());
    }

    public static ApiResponse<Object> error(String message, Object details) {
        return new ApiResponse<>(false, message, details, Instant.now());
    }
}
