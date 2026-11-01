<?php
declare(strict_types=1);

// Optional local.php returns an array using the same keys; it is web-blocked.
// Explicit environment values take priority (including isolated test databases).
$config = [
    'host' => '127.0.0.1', 'port' => '3306', 'name' => 'ehuli',
    'user' => 'root', 'password' => '',
];
if (is_file(__DIR__ . '/local.php')) {
    $local = require __DIR__ . '/local.php';
    if (is_array($local)) {
        $config = array_replace($config, $local);
    }
}
foreach (array_keys($config) as $key) {
    $value = getenv('EHULI_DB_' . strtoupper($key));
    if ($value !== false) {
        $config[$key] = $value;
    }
}
return $config;
