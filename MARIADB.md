# MariaDB Quick Start Guide

This guide provides specific instructions for using the SQL Schema Comparator with MariaDB databases.

## Prerequisites

- Node.js 14+ installed
- MariaDB 10.2+ running and accessible
- Database user with appropriate permissions

## Quick Setup for MariaDB

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure for MariaDB**:
   ```bash
   cp env.example .env
   ```

3. **Edit `.env` file** with your MariaDB settings:
   ```env
   SOURCE_DB_TYPE=mariadb
   SOURCE_DB_HOST=localhost
   SOURCE_DB_PORT=3306
   SOURCE_DB_USER=your_user
   SOURCE_DB_PASSWORD=your_password
   SOURCE_DB_NAME=source_database

   TARGET_DB_TYPE=mariadb
   TARGET_DB_HOST=localhost
   TARGET_DB_PORT=3306
   TARGET_DB_USER=your_user
   TARGET_DB_PASSWORD=your_password
   TARGET_DB_NAME=target_database
   ```

## MariaDB-Specific Features

### Automatic Detection
The tool automatically detects when you're connected to MariaDB:
```bash
Connected to mariadb database: mydb
Detected MariaDB: 10.6.14-MariaDB-log
```

### Enhanced Schema Extraction
- Full column type extraction (e.g., `varchar(255)` instead of just `varchar`)
- Collation information capture
- MariaDB-specific constraint handling
- UTF8MB4 character set support

### Optimized SQL Generation
Generated SQL uses MariaDB-specific syntax:
- Proper foreign key constraint syntax
- MariaDB-style identifier escaping with backticks
- Full column type preservation in ALTER statements

## Testing Your Setup

Test your MariaDB connection:
```bash
npm run validate
```

Run MariaDB-specific compatibility tests:
```bash
npm run test-mariadb
```

## Common MariaDB Use Cases

### 1. Production to Staging Sync
```bash
# Compare production to staging
node index.js compare -o staging-sync.sql
```

### 2. Development Schema Updates
```bash
# Compare development to production
node index.js compare -o dev-updates.sql
```

### 3. JSON Output for CI/CD
```bash
# Generate JSON for automated processing
node index.js compare -f json -o schema-diff.json
```

## MariaDB Permissions

Ensure your MariaDB user has the following permissions:

```sql
-- Grant necessary permissions
GRANT SELECT ON information_schema.* TO 'your_user'@'%';
GRANT SELECT ON your_database.* TO 'your_user'@'%';

-- For complete schema access
GRANT SHOW VIEW ON your_database.* TO 'your_user'@'%';
```

## Troubleshooting MariaDB Issues

### Connection Issues
```bash
# Test basic connectivity
mysql -h localhost -u your_user -p your_database

# Test with the validation command
npm run validate
```

### Schema Extraction Issues
If you encounter "Unknown column" errors:
```bash
# Run the constraint-specific test
npm run test-constraints

# This will help diagnose MariaDB version compatibility issues
```

### Permission Errors
```sql
-- Check current permissions
SHOW GRANTS FOR CURRENT_USER();

-- Grant required permissions for schema comparison
GRANT SELECT ON information_schema.* TO 'your_user'@'%';
```

### Character Set Issues
Ensure your databases use UTF8MB4:
```sql
-- Check database charset
SELECT SCHEMA_NAME, DEFAULT_CHARACTER_SET_NAME, DEFAULT_COLLATION_NAME 
FROM information_schema.SCHEMATA 
WHERE SCHEMA_NAME = 'your_database';
```

### Common Error Solutions

**"Unknown column 'rc.CONSTRAINT_TYPE'"**
- This has been fixed in the latest version
- Make sure you're using the updated schema extractor
- Run `npm run test-constraints` to verify

**"Access denied for user"**
- Check username and password in `.env` file
- Ensure user has proper permissions
- Test with MariaDB client first

## MariaDB Best Practices

1. **Use `mariadb` as DB_TYPE**: While `mysql` works, `mariadb` provides better optimization
2. **UTF8MB4 Character Set**: Recommended for full Unicode support
3. **Regular Schema Backups**: Always backup before applying patches
4. **Test in Staging**: Apply patches to staging environment first

## Example MariaDB Patch Script

```sql
-- Database Schema Patch Script
-- Generated on: 2024-01-15T10:30:00.000Z
-- Database Type: mariadb

-- Create new tables
CREATE TABLE `users` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `username` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_username` (`username`),
  UNIQUE KEY `unique_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Modify existing tables
ALTER TABLE `orders` ADD COLUMN `status` enum('pending','processing','shipped','delivered','cancelled') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending';
ALTER TABLE `orders` ADD COLUMN `total_amount` decimal(10,2) NOT NULL DEFAULT 0.00;

-- Create foreign key constraints
ALTER TABLE `orders` ADD CONSTRAINT `fk_orders_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`);
```

## Support

For MariaDB-specific issues:
1. Check MariaDB logs: `/var/log/mysql/error.log`
2. Verify user permissions
3. Test connectivity with MariaDB client
4. Run the built-in test: `npm run test-mariadb`
