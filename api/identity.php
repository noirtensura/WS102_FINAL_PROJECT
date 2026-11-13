<?php
declare(strict_types=1);

const IDENTITY_MAX_FILE_BYTES = 2097152;
const IDENTITY_MAX_REQUEST_BYTES = 4325376;

function identityConfig(): array
{
    return require dirname(__DIR__) . '/config/identity.php';
}

function identityPublicConfig(): array
{
    $cfg = identityConfig();
    $configured = is_string($cfg['diditApiKey']) && trim($cfg['diditApiKey']) !== '';
    return ['enabled' => $configured && extension_loaded('curl'), 'required' => $configured,
        'provider' => 'Didit', 'ltoRegistryEnabled' => trim((string) $cfg['verihubsAppId']) !== '' && trim((string) $cfg['verihubsApiKey']) !== '',
        'maxFileBytes' => IDENTITY_MAX_FILE_BYTES];
}

function identityName(string $name): string
{
    // Exact normalized token matching tolerates surname-first and punctuation, not missing names.
    if (function_exists('iconv')) {
        $latin = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $name);
        if ($latin !== false) {
            $name = $latin;
        }
    }
    $tokens = preg_split('/[^A-Z0-9]+/', strtoupper($name), -1, PREG_SPLIT_NO_EMPTY);
    sort($tokens);
    return implode(' ', $tokens);
}

function identityUpload(string $key, bool $required): ?CURLFile
{
    $file = $_FILES[$key] ?? null;
    if ($file === null || (is_array($file) && ($file['error'] ?? null) === UPLOAD_ERR_NO_FILE)) {
        if (!$required) {
            return null;
        }
        throw new ApiError(422, 'Upload both sides of your ID, or the photo page of your passport.', [$key => 'This image is required.']);
    }
    if (!is_array($file) || !is_int($file['error'] ?? null) || $file['error'] !== UPLOAD_ERR_OK
        || !is_string($file['tmp_name'] ?? null) || !is_uploaded_file($file['tmp_name'])) {
        throw new ApiError(422, 'The ID image could not be uploaded. Use a JPEG or PNG up to 2 MB.', [$key => 'Choose a valid image.']);
    }
    $size = filesize($file['tmp_name']);
    if ($size === false || $size < 1 || $size > IDENTITY_MAX_FILE_BYTES) {
        throw new ApiError(422, 'Each ID image must be 2 MB or smaller.', [$key => 'Choose an image up to 2 MB.']);
    }
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
    $dimensions = @getimagesize($file['tmp_name']);
    if (!in_array($mime, ['image/jpeg', 'image/png'], true) || !$dimensions || $dimensions[0] < 1 || $dimensions[1] < 1
        || $dimensions[0] * $dimensions[1] > 40000000 || ($dimensions['mime'] ?? '') !== $mime) {
        throw new ApiError(422, 'Upload an actual JPEG or PNG photograph of your ID.', [$key => 'This is not a supported image.']);
    }
    // Do not use a client-supplied filename and never move the image into web storage.
    return new CURLFile($file['tmp_name'], $mime, $key . ($mime === 'image/png' ? '.png' : '.jpg'));
}

function identityProviderRequest(string $provider, array|string $body, array $headers, array $cfg): array
{
    $production = $provider === 'Didit' ? 'https://verification.didit.me/v3/id-verification/' : 'https://api.verihubs.com/philippines/driving-license/verify';
    $url = $cfg[$provider === 'Didit' ? 'diditEndpoint' : 'verihubsEndpoint'];
    $parts = is_string($url) ? parse_url($url) : false;
    // Loopback HTTP is exclusively for the isolated CLI development-server test harness.
    $testEndpoint = PHP_SAPI === 'cli-server' && getenv('EHULI_IDENTITY_TEST_MODE') === '1'
        && $parts && ($parts['scheme'] ?? '') === 'http' && ($parts['host'] ?? '') === '127.0.0.1'
        && !isset($parts['user']) && !isset($parts['pass']);
    if ($url !== $production && !$testEndpoint) {
        throw new ApiError(503, 'The identity verification service is not configured correctly. Contact the administrator.');
    }
    foreach ($headers as $header) {
        if (preg_match('/[\r\n]/', $header)) {
            throw new ApiError(503, 'The identity verification credentials are not configured correctly.');
        }
    }
    $response = '';
    $curl = curl_init($url);
    curl_setopt_array($curl, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body,
        CURLOPT_HTTPHEADER => ['Accept: application/json', ...$headers], CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_TIMEOUT => 20, CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_PROTOCOLS => $testEndpoint ? CURLPROTO_HTTP : CURLPROTO_HTTPS,
        CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_WRITEFUNCTION => static function ($handle, string $chunk) use (&$response): int {
            // Non-persisted Didit results may include inline image data; none is returned or saved.
            if (strlen($response) + strlen($chunk) > 16777216) {
                return 0;
            }
            $response .= $chunk;
            return strlen($chunk);
        }]);
    if (is_string($cfg['caFile']) && $cfg['caFile'] !== '') {
        curl_setopt($curl, CURLOPT_CAINFO, $cfg['caFile']);
    }
    $ok = curl_exec($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    $errno = curl_errno($curl);
    curl_close($curl);
    if ($ok === false || $status !== 200) {
        // Never log the request, credentials, document images, or provider response.
        error_log('[eHuli identity] ' . $provider . ' request failed; HTTP ' . $status . ', transport ' . $errno);
        throw new ApiError(503, 'The ID checking service is unavailable. Try again later or contact the administrator.');
    }
    try {
        $data = json_decode($response, true, 64, JSON_THROW_ON_ERROR);
    } catch (JsonException $error) {
        throw new ApiError(503, 'The ID checking service returned an unreadable result. Please try again later.');
    }
    if (!is_array($data)) {
        throw new ApiError(503, 'The ID checking service returned an incomplete result. Please try again later.');
    }
    return $data;
}

function identityDocumentResult(array $response, string $name, string $license, string $type): array
{
    $doc = $response['id_verification'] ?? null;
    if (!is_array($doc) || !in_array($doc['status'] ?? null, ['Approved', 'Declined', 'In Review'], true)) {
        throw new ApiError(503, 'The ID checking service returned an incomplete result. Please try again later.');
    }
    $string = static fn(string $key): string => is_string($doc[$key] ?? null) ? trim($doc[$key]) : '';
    $documentType = $string('document_type');
    $typeName = strtoupper(preg_replace('/[^a-zA-Z]/', '', $documentType));
    $isLicense = in_array($typeName, ['DRIVINGLICENSE', 'DRIVINGLICENCE', 'DRIVERSLICENSE', 'DRIVERSLICENCE', 'DRIVERLICENSE', 'DRIVERLICENCE'], true);
    $typeMatch = match ($type) {
        'driving_license' => $isLicense,
        'passport' => $typeName === 'PASSPORT',
        'identity_card' => in_array($typeName, ['IDENTITYCARD', 'IDCARD', 'NATIONALID', 'NATIONALIDENTITYCARD'], true),
    };
    $fullName = $string('full_name') ?: trim($string('first_name') . ' ' . $string('last_name'));
    $nameMatch = identityName($name) !== '' && identityName($name) === identityName($fullName);
    $number = normalizedIdentifier($string('document_number'));
    $licenseMatch = $license !== '' ? $isLicense && $number !== '' && $number === normalizedIdentifier($license) : null;
    $expiration = $string('expiration_date');
    $date = $expiration !== '' ? DateTimeImmutable::createFromFormat('!Y-m-d', $expiration) : false;
    $validDate = $date && $date->format('Y-m-d') === $expiration;
    $expired = $validDate && $expiration < date('Y-m-d');
    $countryMatch = $type !== 'driving_license' || $string('issuing_state') === 'PHL';
    $issues = [];
    if ($doc['status'] !== 'Approved') $issues[] = 'The document provider did not approve this image.';
    if (!$typeMatch) $issues[] = 'The detected document type does not match your selection.';
    if (!$nameMatch) $issues[] = 'The name on the ID needs administrator review.';
    if ($licenseMatch === false) $issues[] = 'The uploaded license number does not match your registration.';
    if (!$countryMatch) $issues[] = 'An LTO license issued in the Philippines is required.';
    if ($expired) $issues[] = 'The document has expired.';
    if (($expiration !== '' && !$validDate) || ($type === 'driving_license' && !$validDate)) $issues[] = 'The document expiry date could not be confirmed.';
    if ($number === '') $issues[] = 'The document number could not be read.';
    if (!is_array($doc['warnings'] ?? null) || count($doc['warnings']) > 0) $issues[] = 'The document provider reported issues requiring review.';
    return ['status' => $issues ? 'Needs review' : 'Passed',
        'message' => $issues ? implode(' ', $issues) : 'Document checks passed. Administrator approval is still required.',
        'documentType' => substr($documentType, 0, 80),
        'maskedNumber' => $number !== '' ? '****' . substr($number, -4) : '',
        'expirationDate' => $validDate ? $expiration : '', 'nameMatch' => $nameMatch,
        'licenseMatch' => $licenseMatch, 'registryStatus' => $type === 'driving_license' ? 'Not configured' : 'Not applicable',
        'checkedAt' => date(DATE_ATOM)];
}

function identityRegistryResult(array $response): string
{
    $found = $response['data']['card_no'] ?? null;
    if (!is_bool($found)) {
        throw new ApiError(503, 'The license checking service returned an incomplete result. Please try again later.');
    }
    return $found ? 'Found' : 'Not found';
}

function actionIdentityCheck(array $input): array
{
    // Share the persistent registration quota: checks cannot become an unlimited paid API proxy.
    reserveAuthAttempt('register', 'identity-check');
    unset($_SESSION['identity_check']);
    $cfg = identityConfig();
    if (!identityPublicConfig()['enabled']) {
        throw new ApiError(503, 'Online ID checking is unavailable. Contact the administrator for manual ID review.');
    }
    $role = enumField($input, 'role', ['owner', 'personnel']);
    $name = textField($input, 'name', 150, true);
    $license = $role === 'owner' ? strtoupper(textField($input, 'license', 40, true)) : '';
    $type = enumField($input, 'documentType', $role === 'owner' ? ['driving_license'] : ['driving_license', 'identity_card', 'passport']);
    if (($input['consent'] ?? null) !== '1') {
        throw new ApiError(422, 'Consent is required before sending your ID to the verification providers.', ['consent' => 'Confirm your consent.']);
    }
    if ($license !== '' && !preg_match('/^[A-Z]\d{2}-\d{2}-\d{6}$/D', $license)) {
        throw new ApiError(422, 'Enter your LTO license number in A12-34-123456 format.', ['license' => 'Use the number printed on your license.']);
    }
    foreach (array_keys($_FILES) as $key) {
        if (!in_array($key, ['frontImage', 'backImage'], true)) {
            throw new ApiError(422, 'Upload only the front and back ID images.');
        }
    }
    $front = identityUpload('frontImage', true);
    $back = identityUpload('backImage', $type !== 'passport');
    // Network requests happen before registration's database transaction.
    set_time_limit(55);
    $body = ['front_image' => $front, 'perform_document_liveness' => 'true', 'save_api_request' => 'false'];
    if ($back) $body['back_image'] = $back;
    $response = identityProviderRequest('Didit', $body, ['x-api-key: ' . trim($cfg['diditApiKey'])], $cfg);
    $check = identityDocumentResult($response, $name, $license, $type);
    if ($type === 'driving_license' && identityPublicConfig()['ltoRegistryEnabled']) {
        // Lookup only the number extracted from a matching Philippine license, not an arbitrary typed number.
        if ($check['status'] === 'Passed') {
            $number = strtoupper($response['id_verification']['document_number']);
            $normalized = normalizedIdentifier($number);
            if (!preg_match('/^[A-Z]\d{10}$/D', $normalized)) {
                $check['status'] = 'Needs review';
                $check['message'] = 'The detected LTO license number has an unexpected format.';
                $check['registryStatus'] = 'Not checked';
            } else {
                $card = substr($normalized, 0, 3) . '-' . substr($normalized, 3, 2) . '-' . substr($normalized, 5);
                $registry = identityProviderRequest('Verihubs', json_encode(['card_no' => $card], JSON_THROW_ON_ERROR),
                    ['Content-Type: application/json', 'App-ID: ' . trim($cfg['verihubsAppId']), 'API-Key: ' . trim($cfg['verihubsApiKey'])], $cfg);
                $check['registryStatus'] = identityRegistryResult($registry);
                if ($check['registryStatus'] === 'Not found') {
                    $check['status'] = 'Needs review';
                    $check['message'] = 'The license number was not found by the registry provider. Administrator review is required.';
                }
            }
        } else {
            $check['registryStatus'] = 'Not checked';
        }
    }
    $token = bin2hex(random_bytes(32));
    $_SESSION['identity_check'] = ['token' => $token, 'expires' => time() + 900,
        'role' => $role, 'name' => $name, 'license' => $license, 'check' => $check];
    return ['token' => $token, 'check' => $check];
}

function identityRegistrationReceipt(array $input, string $role, string $name, ?string $license): ?array
{
    $token = textField($input, 'identityToken', 64);
    if ($token === '' && !identityPublicConfig()['required']) {
        return null;
    }
    $saved = $_SESSION['identity_check'] ?? null;
    if (!$saved || $token === '' || !hash_equals($saved['token'], $token) || $saved['expires'] < time()
        || $saved['role'] !== $role || $saved['name'] !== $name || $saved['license'] !== ($license ?? '')) {
        throw new ApiError(422, 'Check your uploaded ID again before submitting. The ID check expires after 15 minutes and must match your registration.', ['identityToken' => 'A current ID check is required.']);
    }
    return $saved['check'];
}
