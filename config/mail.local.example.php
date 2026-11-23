<?php
declare(strict_types=1);

// Copy to mail.local.php. This local file is ignored by Git and blocked by Apache.
return [
    'host' => 'smtp.gmail.com', 'port' => 587, 'security' => 'tls',
    'username' => 'your-address@gmail.com',
    'password' => '', // Gmail app password, not your Google account password.
    'fromEmail' => 'your-address@gmail.com', 'fromName' => 'eHuli',
    'baseUrl' => 'http://localhost/WS102_FINAL_PROJECT/',
];
