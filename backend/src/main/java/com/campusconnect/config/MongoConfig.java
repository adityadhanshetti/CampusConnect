package com.campusconnect.config;

import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.autoconfigure.mongo.MongoProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.mongodb.config.EnableMongoAuditing;

/** Switches on @CreatedDate / @LastModifiedDate for every document. */
@Configuration
@EnableMongoAuditing
public class MongoConfig {

    /**
     * MongoDB Atlas's default connection string omits the database name (e.g. ...mongodb.net/?appName=...).
     * Fall back to "campusconnect" when neither MONGODB_URI nor spring.data.mongodb.database specifies one.
     */
    @Bean
    static BeanPostProcessor defaultMongoDatabaseFallback() {
        return new BeanPostProcessor() {
            @Override
            public Object postProcessAfterInitialization(Object bean, String beanName) {
                if (bean instanceof MongoProperties props
                        && (props.getDatabase() == null || props.getDatabase().isBlank())
                        && props.getUri() != null && !props.getUri().isBlank()) {
                    String db = extractDatabaseName(props.getUri());
                    if (db == null || db.isBlank()) {
                        props.setDatabase("campusconnect");
                    }
                }
                return bean;
            }
        };
    }

    static String extractDatabaseName(String uri) {
        int scheme = uri.indexOf("://");
        if (scheme < 0) {
            return null;
        }
        String rest = uri.substring(scheme + 3);
        int query = rest.indexOf('?');
        if (query >= 0) {
            rest = rest.substring(0, query);
        }
        int at = rest.lastIndexOf('@');
        int slash = rest.indexOf('/', at >= 0 ? at : 0);
        if (slash < 0 || slash == rest.length() - 1) {
            return null;
        }
        String db = rest.substring(slash + 1).trim();
        return db.isEmpty() ? null : db;
    }
}
