package com.campusconnect.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.data.mongodb.config.EnableMongoAuditing;

/** Switches on @CreatedDate / @LastModifiedDate for every document. */
@Configuration
@EnableMongoAuditing
public class MongoConfig {
}
