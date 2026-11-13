<?php
declare(strict_types=1);

// Credentials stay on the server. Explicit environment values override local configuration.
$config = ['diditApiKey' => '', 'verihubsAppId' => '', 'verihubsApiKey' => '', 'caFile' => '',
    'diditEndpoint' => 'https://verification.didit.me/v3/id-verification/',
    'verihubsEndpoint' => 'https://api.verihubs.com/philippines/driving-license/verify'];
if (is_file(__DIR__ . '/identity.local.php')) {
    $local = require __DIR__ . '/identity.local.php';
    if (is_array($local)) {
        $config = array_replace($config, $local);
    }
}
$environment = ['diditApiKey' => 'DIDIT_API_KEY', 'verihubsAppId' => 'VERIHUBS_APP_ID',
    'verihubsApiKey' => 'VERIHUBS_API_KEY', 'caFile' => 'CA_FILE',
    'diditEndpoint' => 'DIDIT_ENDPOINT', 'verihubsEndpoint' => 'VERIHUBS_ENDPOINT'];
foreach ($environment as $key => $suffix) {
    $value = getenv('EHULI_IDENTITY_' . $suffix);
    if ($value !== false) {
        $config[$key] = $value;
    }
}
return $config;
