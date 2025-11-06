# SQL Schema Comparator

A Node.js tool to compare database schemas between two databases and generate SQL patch scripts to synchronize them. Supports MySQL and PostgreSQL databases, including tables, views, indexes, and constraints comparison.

## Features

- 🔍 **Schema Comparison**: Compare tables, columns, views, indexes, and constraints
- 🚀 **Multi-Database Support**: Works with MySQL and PostgreSQL
- 📄 **SQL Patch Generation**: Automatically generates SQL scripts to patch target database
- 🎨 **Colorful CLI Output**: Beautiful command-line interface with colored output
- ⚙️ **Environment Configuration**: Uses .env files for secure database configuration
- 🔧 **Validation**: Built-in database connection validation

## Installation

1. Clone this repository or download the source code
2. Install dependencies:

```bash
npm install
```

3. Copy the environment example file and configure your databases:

```bash
cp env.example .env
```

## Configuration

Edit the `.env` file with your database connection details:

```env
# Source Database Configuration (MariaDB)
SOURCE_DB_TYPE=mariadb
SOURCE_DB_HOST=localhost
SOURCE_DB_PORT=3306
SOURCE_DB_USER=root
SOURCE_DB_PASSWORD=password
SOURCE_DB_NAME=source_database

# Target Database Configuration (MariaDB)
TARGET_DB_TYPE=mariadb
TARGET_DB_HOST=localhost
TARGET_DB_PORT=3306
TARGET_DB_USER=root
TARGET_DB_PASSWORD=password
TARGET_DB_NAME=target_database
```

### Supported Database Types

- `mysql` - MySQL 5.7+
- `mariadb` - MariaDB 10.2+ (recommended for MariaDB installations)
- `postgres` - PostgreSQL 9.6+

**Note for MariaDB users**: While you can use `mysql` as the database type for MariaDB (since MariaDB is MySQL-compatible), using `mariadb` as the type provides better compatibility and MariaDB-specific optimizations.

## MariaDB-Specific Features

When using MariaDB, the tool provides several enhancements:

- **Automatic Engine Detection**: Detects whether you're connecting to MariaDB or MySQL and logs the version
- **MariaDB-Specific SQL Generation**: Uses MariaDB-optimized SQL syntax for constraint handling
- **Enhanced Schema Extraction**: Captures MariaDB-specific column types and collations
- **Character Set Support**: Properly handles UTF8MB4 character sets
- **Optimized Connection Settings**: Uses MariaDB-recommended connection parameters

### MariaDB Configuration Example

```env
# For MariaDB with custom port and SSL
SOURCE_DB_TYPE=mariadb
SOURCE_DB_HOST=mariadb.example.com
SOURCE_DB_PORT=3307
SOURCE_DB_USER=db_user
SOURCE_DB_PASSWORD=secure_password
SOURCE_DB_NAME=production_db

TARGET_DB_TYPE=mariadb
TARGET_DB_HOST=localhost
TARGET_DB_PORT=3306
TARGET_DB_USER=root
TARGET_DB_PASSWORD=dev_password
TARGET_DB_NAME=staging_db
```

## Usage

### Compare Schemas

Compare two database schemas and generate a SQL patch script:

```bash
node index.js compare
```

#### Options

- `-o, --output <file>` - Output file for patch script (default: `patch.sql`)
- `-f, --format <format>` - Output format: `sql` or `json` (default: `sql`)

#### Examples

```bash
# Generate SQL patch script (default)
node index.js compare

# Specify custom output file
node index.js compare -o migration.sql

# Generate JSON output for programmatic use
node index.js compare -f json -o differences.json
```

### Validate Configuration

Test your database connections and validate configuration:

```bash
node index.js validate
```

This command will:
- Check all required environment variables are set
- Validate database connection parameters
- Test connectivity to both source and target databases

## Schema Elements Compared

### Tables
- Table creation/deletion
- Column addition/removal/modification
- Data types, nullability, defaults
- Primary keys and column properties

### Views
- View creation/deletion/modification
- View definition changes

### Indexes
- Index creation/deletion
- Unique constraints
- Multi-column indexes

### Constraints
- Foreign key constraints
- Unique constraints
- Primary key constraints

## Generated SQL Patch Scripts

The generated SQL patch scripts include:

1. **Constraint Removal** - Drops foreign keys and constraints that will interfere with table modifications
2. **Index Removal** - Drops indexes that need to be recreated
3. **View Removal** - Drops views that are removed or modified
4. **Table Removal** - Drops tables that exist in target but not in source
5. **Table Creation** - Creates new tables from source
6. **Table Modifications** - Alters existing tables (add/remove/modify columns)
7. **Index Creation** - Creates new indexes
8. **Constraint Creation** - Adds new foreign keys and constraints
9. **View Creation** - Creates new and modified views

## Example Output

```bash
🔍 Starting database schema comparison...
📡 Connecting to source database...
Connected to mariadb database: source_db
Detected MariaDB: 10.6.14-MariaDB-log
📡 Connecting to target database...
Connected to mariadb database: target_db
Detected MariaDB: 10.6.14-MariaDB-log
📊 Extracting source schema...
📊 Extracting target schema...
🔍 Comparing schemas...
✅ Schema differences found!

📋 Schema Differences Summary:
  ➕ Tables to add: 2
     - users
     - products
  🔄 Tables to modify: 1
     - orders
       ➕ Add 2 column(s)
       🔄 Modify 1 column(s)
  ➕ Views to add: 1
     - user_orders_view

📄 Patch script generated: patch.sql
```

## Example Patch Script

```sql
-- Database Schema Patch Script
-- Generated on: 2024-01-15T10:30:00.000Z
-- Database Type: mariadb

-- Create new tables
CREATE TABLE `users` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
);

-- Modify existing tables
ALTER TABLE `orders` ADD COLUMN `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending';
ALTER TABLE `orders` ADD COLUMN `total_amount` decimal(10,2) NOT NULL DEFAULT 0.00;

-- Create views (new and modified)
CREATE VIEW `user_orders_view` AS 
SELECT u.name, u.email, o.total_amount, o.status 
FROM users u 
JOIN orders o ON u.id = o.user_id;
```

## Error Handling

The tool includes comprehensive error handling for:
- Invalid database connections
- Missing environment variables
- Unsupported database types
- SQL execution errors
- Network connectivity issues

## Troubleshooting

### Common Issues

1. **Connection Refused**
   - Check database server is running
   - Verify host and port settings
   - Check firewall settings

2. **Authentication Failed**
   - Verify username and password
   - Check user permissions
   - Ensure user has SELECT privileges on information_schema

3. **Missing Environment Variables**
   - Ensure `.env` file exists
   - Check all required variables are set
   - Use `node index.js validate` to check configuration

### Debug Mode

Set `NODE_ENV=development` for additional debug information:

```bash
NODE_ENV=development node index.js compare
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Dependencies

- `mysql2` - MySQL database driver
- `pg` - PostgreSQL database driver  
- `dotenv` - Environment variable management
- `commander` - Command-line interface
- `chalk` - Terminal string styling
