<?php
declare(strict_types=1);

$config = [
    'host' => '', 'port' => 587, 'security' => 'tls',
    'username' => '', 'password' => '', 'fromEmail' => '', 'fromName' => 'eHuli',
    'baseUrl' => 'http://localhost/WS102_FINAL_PROJECT/',
    'timeout' => 10, 'caFile' => '',
];
if (is_file(__DIR__ . '/mail.local.php')) {
    $local = require __DIR__ . '/mail.local.php';
    if (is_array($local)) {
        $config = array_replace($config, $local);
    }
}
$environment = ['host' => 'HOST', 'port' => 'PORT', 'security' => 'SECURITY', 'username' => 'USERNAME', 'password' => 'PASSWORD', 'fromEmail' => 'FROM_EMAIL', 'fromName' => 'FROM_NAME', 'baseUrl' => 'BASE_URL', 'timeout' => 'TIMEOUT', 'caFile' => 'CA_FILE'];
foreach ($environment as $key => $suffix) {
    $value = getenv('EHULI_SMTP_' . $suffix);
    if ($value !== false) {
        $config[$key] = $value;
    }
}
return $config;
