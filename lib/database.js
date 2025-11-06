const mysql = require('mysql2/promise');
const { Pool } = require('pg');

class DatabaseConnection {
  constructor(config) {
    this.config = config;
    this.connection = null;
  }

  async connect() {
    try {
      if (this.config.type === 'mysql' || this.config.type === 'mariadb') {
        this.connection = await mysql.createConnection({
          host: this.config.host,
          port: this.config.port,
          user: this.config.user,
          password: this.config.password,
          database: this.config.database,
          // MariaDB specific optimizations
          charset: 'utf8mb4',
          timeout: 60000,
          acquireTimeout: 60000,
          reconnect: true,
          // Handle MariaDB/MySQL SQL modes (more permissive for schema reading)
          multipleStatements: false
        });
        
        // Detect if we're actually connecting to MariaDB
        await this.detectDatabaseEngine();
      } else if (this.config.type === 'postgres') {
        this.connection = new Pool({
          host: this.config.host,
          port: this.config.port,
          user: this.config.user,
          password: this.config.password,
          database: this.config.database
        });
      } else {
        throw new Error(`Unsupported database type: ${this.config.type}`);
      }
      console.log(`Connected to ${this.config.type} database: ${this.config.database}`);
    } catch (error) {
      throw new Error(`Failed to connect to database: ${error.message}`);
    }
  }

  async query(sql, params = []) {
    try {
      if (this.config.type === 'mysql' || this.config.type === 'mariadb') {
        const [rows] = await this.connection.execute(sql, params);
        return rows;
      } else if (this.config.type === 'postgres') {
        const result = await this.connection.query(sql, params);
        return result.rows;
      }
    } catch (error) {
      throw new Error(`Query failed: ${error.message}`);
    }
  }

  async close() {
    try {
      if (this.connection) {
        if (this.config.type === 'mysql' || this.config.type === 'mariadb') {
          await this.connection.end();
        } else if (this.config.type === 'postgres') {
          await this.connection.end();
        }
        console.log(`Disconnected from ${this.config.type} database`);
      }
    } catch (error) {
      console.error(`Error closing database connection: ${error.message}`);
    }
  }

  async detectDatabaseEngine() {
    try {
      const [rows] = await this.connection.execute('SELECT VERSION() as version');
      const version = rows[0].version.toLowerCase();
      
      if (version.includes('mariadb')) {
        this.actualEngine = 'mariadb';
        this.engineVersion = version;
        console.log(`Detected MariaDB: ${version}`);
      } else {
        this.actualEngine = 'mysql';
        this.engineVersion = version;
        console.log(`Detected MySQL: ${version}`);
      }
    } catch (error) {
      console.warn(`Could not detect database engine: ${error.message}`);
      this.actualEngine = this.config.type;
    }
  }

  isMariaDB() {
    return this.actualEngine === 'mariadb' || this.config.type === 'mariadb';
  }

  isMySQLCompatible() {
    return this.config.type === 'mysql' || this.config.type === 'mariadb';
  }
}

module.exports = DatabaseConnection;
