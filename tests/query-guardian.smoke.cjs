// Run after compiling the shared classifier with tsc (see README).
const assert = require('node:assert/strict');
const { analyzeSqlRisk } = require(process.argv[2]);
const cases = [
 ['SHOW FULL COLUMNS FROM db_test.users;', 'low'],
 ['SHOW FULL COLUMNS FROM `db_test`.`users`;', 'low'],
 ['SHOW DATABASES', 'low'], ['SHOW TABLES FROM db_test', 'low'],
 ["SHOW FULL TABLES LIKE 'users%'", 'low'], ['SHOW CREATE TABLE users', 'low'],
 ['SHOW INDEX FROM users', 'low'], ['DESCRIBE users', 'low'],
 ['DESC `users` `id`', 'low'], ['SHOW TABLE STATUS', 'low'],
 ['SHOW COLUMNS FROM users WHERE 1=1', 'unknown'],
 ['SHOW WARNINGS', 'unknown'], ['EXPLAIN ANALYZE SELECT * FROM users', 'unknown'],
 ['SHOW TABLES; DROP TABLE users', 'critical'],
 ['SHOW TABLES; SHOW DATABASES', 'high'],
 ['SHOW TABLES /*!50000 INTO OUTFILE \'x\' */', 'unknown'],
 ['DELETE FROM users', 'critical'], ['UPDATE users SET id=1 WHERE id=2', 'high'],
 ['ALTER TABLE users MODIFY id INT AUTO_INCREMENT', 'critical'],
 ['SELECT * FROM users', 'low'], ['SHOW TABLES garbage', 'unknown'],
 ['SHOW TABLES /* comment */;', 'low'], ['SHOW TABLES; CALL x()', 'unknown'],
];
for (const [sql, level] of cases) assert.equal(analyzeSqlRisk(sql).level, level, sql);
console.log(`${cases.length} classifier tests passed`);
