// src/config/database.config.js
const mongoose = require("mongoose");

const dbConfig = {
  development: {
    uri:
      process.env.MONGODB_URI ||
      "mongodb://nirmalkanth29_db_user:icKigRp44B0pCe4U@ac-fnyph4d-shard-00-00.ljfoyk9.mongodb.net:27017,ac-fnyph4d-shard-00-01.ljfoyk9.mongodb.net:27017,ac-fnyph4d-shard-00-02.ljfoyk9.mongodb.net:27017/?ssl=true&replicaSet=atlas-qvmmmx-shard-0&authSource=admin&appName=Cluster0",
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000,
    },
  },
  production: {
    uri: process.env.MONGODB_URI,
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    },
  },
};

module.exports = dbConfig[process.env.NODE_ENV || "development"];
