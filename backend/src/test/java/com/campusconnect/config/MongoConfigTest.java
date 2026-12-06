package com.campusconnect.config;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.autoconfigure.mongo.MongoProperties;

class MongoConfigTest {

    @Test
    void setsDefaultDatabaseOnlyWhenUriOmitsDatabaseName() {
        BeanPostProcessor bpp = MongoConfig.defaultMongoDatabaseFallback();

        MongoProperties atlasWithoutDb = new MongoProperties();
        atlasWithoutDb.setUri("mongodb+srv://user:pass@cluster.mongodb.net/?retryWrites=true&w=majority");
        bpp.postProcessAfterInitialization(atlasWithoutDb, "mongoProperties");
        assertEquals("campusconnect", atlasWithoutDb.getDatabase());

        MongoProperties withExplicitDbInUri = new MongoProperties();
        withExplicitDbInUri.setUri("mongodb://localhost:27017/campusconnect_test");
        bpp.postProcessAfterInitialization(withExplicitDbInUri, "mongoProperties");
        assertNull(withExplicitDbInUri.getDatabase());
    }
}
