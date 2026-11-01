<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require_once dirname(__DIR__) . '/api/lib.php';
require_once dirname(__DIR__) . '/api/actions.php';

$options = getopt('', ['username:', 'name:', 'email:', 'password-stdin', 'help']);
if (isset($options['help'])) {
    echo "Create the first real eHuli administrator. No default password is supplied.\n\n";
    echo "Interactive: php scripts/create-admin.php\n";
    echo "Automation:  php scripts/create-admin.php --username=NAME --name=FULLNAME --email=EMAIL --password-stdin\n";
    echo "With --password-stdin, supply the password as one line on standard input.\n";
    echo "Import database/ehuli.sql first. The command refuses to run if an administrator already exists.\n";
    exit(0);
}

function prompt(string $label): string
{
    fwrite(STDOUT, $label . ': ');
    $line = fgets(STDIN);
    if ($line === false) {
        throw new RuntimeException('Required input was not provided.');
    }
    return rtrim($line, "\r\n");
}

$lockName = null;
try {
    $cfg = require dirname(__DIR__) . '/config/database.php';
    $lockName = 'ehuli-first-admin-' . substr(hash('sha256', $cfg['name']), 0, 32);
    $lock = row('SELECT GET_LOCK(?,10) AS acquired', [$lockName]);
    if (!$lock || (int) $lock['acquired'] !== 1) {
        throw new RuntimeException('Administrator setup is already in progress.');
    }
    if (row("SELECT u.id FROM users u JOIN role_groups g ON g.group_key=u.group_key WHERE g.role='admin' LIMIT 1")) {
        throw new RuntimeException('An administrator already exists. Use the authenticated User Accounts screen to manage accounts.');
    }
    $input = [
        'username' => $options['username'] ?? prompt('Administrator username'),
        'name' => $options['name'] ?? prompt('Administrator full name'),
        'email' => $options['email'] ?? prompt('Administrator email'),
    ];
    if (array_key_exists('password-stdin', $options)) {
        $line = fgets(STDIN);
        if ($line === false) {
            throw new RuntimeException('No password was provided on standard input.');
        }
        $input['password'] = rtrim($line, "\r\n");
    } else {
        $input['password'] = prompt('Administrator password (input may be visible)');
        if ($input['password'] !== prompt('Confirm password')) {
            throw new RuntimeException('The passwords do not match.');
        }
    }
    $username = usernameField($input);
    $name = textField($input, 'name', 150, true);
    $email = emailField($input);
    $password = passwordField($input);
    transaction(static function () use ($username, $name, $email, $password): void {
        assertIdentifiers([$username, $email]);
        query("INSERT INTO users (username,email,password_hash,full_name,group_key,status,verification) VALUES (?,?,?,?,'admin','Active','Verified')", [$username, $email, password_hash($password, PASSWORD_DEFAULT), $name]);
        audit((int) database()->lastInsertId(), 'INITIAL_ADMIN', 'users', 'Initial administrator created using the local setup command.');
    });
    echo "Administrator created. Sign in through the Administrator portal using your chosen credentials.\n";
} catch (Throwable $error) {
    fwrite(STDERR, 'Setup failed: ' . $error->getMessage() . "\n");
    exit(1);
} finally {
    if ($lockName !== null) {
        try {
            query('SELECT RELEASE_LOCK(?)', [$lockName]);
        } catch (Throwable $ignored) {
        }
    }
}
