<?php
declare(strict_types=1);
require_once dirname(__DIR__) . '/config/headers.php';
ehuli_send_page_headers();
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#141518">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <title>Vehicle owner registration &middot; eHuli</title>
  <link rel="icon" type="image/webp" href="../assets/images/ehuli-icon.webp">
  <link rel="apple-touch-icon" href="../assets/images/ehuli-icon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../assets/css/ehuli.css">
</head>
<body>
  <div class="reg-page">
    <main class="reg-shell">
      <header class="reg-topbar">
        <a href="ehuli.php?role=owner" class="brand-ehuli">
          <img src="../assets/images/ehuli-logo.webp" alt="eHuli home" class="brand-logo-img reg-logo-img">
        </a>
        <div class="row wrap">
          <button type="button" class="tb-btn theme-btn-portal" id="reg-theme-btn" data-theme-toggle="web"></button>
          <a href="onboarding.php?role=owner" class="btn btn-g" id="reg-onboarding-link">Onboarding guide</a>
          <a href="ehuli.php?role=owner" class="btn btn-g" id="back-to-signin">Back to sign in</a>
        </div>
      </header>

      <section class="reg-card" aria-labelledby="registration-title">
        <div class="reg-head">
          <div>
            <h1 id="registration-title">Vehicle owner registration</h1>
            <p>Provide your contact and vehicle details for ownership registration</p>
          </div>
        </div>

        <form id="registration-form" data-registration="owner" aria-describedby="registration-status">
          <div class="service-notice" id="registration-status">Your registration will be reviewed by an administrator before account access is granted.</div>

          <div class="reg-grid">
            <div class="col" style="gap:24px">
              <section aria-labelledby="identity-title">
                <h2 class="form-section-title" id="identity-title">Contact &amp; identity</h2>
                <div class="form-grid">
                  <div class="field">
                    <label for="full-name">Full name *</label>
                    <input class="input" id="full-name" name="full-name" type="text" placeholder="Full name" autocomplete="name" required>
                  </div>
                  <div class="field">
                    <label for="email">Email address *</label>
                    <input class="input" id="email" name="email" type="email" placeholder="Email address" autocomplete="email" required>
                  </div>
                  <div class="field">
                    <label for="phone">Contact number *</label>
                    <input class="input" id="phone" name="phone" type="tel" placeholder="Contact number" autocomplete="tel" required>
                  </div>
                  <div class="field">
                    <label for="license">Driver's license number *</label>
                    <input class="input mono" id="license" name="license" type="text" placeholder="Driver's license number" required>
                  </div>
                  <div class="field">
                    <label for="register-password">Password *</label>
                    <div class="pw-wrap">
                      <input class="input" id="register-password" name="password" type="password" autocomplete="new-password" minlength="10" maxlength="72" required aria-describedby="password-requirement">
                      <button type="button" class="eye" aria-label="Show password"></button>
                    </div>
                  </div>
                  <div class="field">
                    <label for="register-confirm">Confirm password *</label>
                    <div class="pw-wrap">
                      <input class="input" id="register-confirm" name="confirm-password" type="password" autocomplete="new-password" minlength="10" maxlength="72" required>
                      <button type="button" class="eye" aria-label="Show password"></button>
                    </div>
                  </div>
                  <p class="hint full" id="password-requirement">Use at least 10 characters, including uppercase and lowercase letters, a number, and a symbol.</p>
                  <div class="full" id="register-pw-meter"></div>
                </div>
              </section>

              <section aria-labelledby="assignment-title">
                <h2 class="form-section-title" id="assignment-title">Vehicle details</h2>
                <div class="form-grid">
                  <div class="field">
                    <label for="vehicle-type">Vehicle type *</label>
                    <select class="select" id="vehicle-type" name="vehicle-type" required>
                      <option value="">Select vehicle type</option>
                      <option>Motorcycle</option>
                      <option>Sedan</option>
                      <option>SUV</option>
                      <option>Pickup</option>
                      <option>Tricycle</option>
                      <option>Van</option>
                      <option>Other</option>
                    </select>
                  </div>
                  <div class="field">
                    <label for="plate">Plate number *</label>
                    <input class="input mono" id="plate" name="plate" type="text" placeholder="Plate number" required>
                  </div>
                  <div class="field">
                    <label for="mv">MV file number *</label>
                    <input class="input mono" id="mv" name="mv" type="text" placeholder="MV file number" required>
                  </div>
                  <div class="field">
                    <label for="make-model">Make and model *</label>
                    <input class="input" id="make-model" name="make-model" type="text" placeholder="Make and model" required>
                  </div>
                </div>
              </section>

              <section aria-labelledby="id-upload-title">
                <h2 class="form-section-title" id="id-upload-title">ID document check</h2>
                <p class="hint" id="id-service-status" role="status">Loading ID check availability...</p>
                <fieldset id="id-upload-fields" disabled style="border:0;padding:0;margin:0" hidden>
                  <div class="form-grid">
                    <div class="field full">
                      <label for="document-type">ID type *</label>
                      <select class="select" id="document-type" name="document-type">
                        <option value="driving_license">LTO driver's license</option>
                      </select>
                    </div>
                    <div class="field">
                      <label for="id-front">Front of ID *</label>
                      <input class="input" id="id-front" name="id-front" type="file" accept="image/jpeg,image/png" aria-describedby="id-upload-help">
                    </div>
                    <div class="field" id="id-back-field">
                      <label for="id-back">Back of ID *</label>
                      <input class="input" id="id-back" name="id-back" type="file" accept="image/jpeg,image/png" aria-describedby="id-upload-help">
                    </div>
                    <p class="hint full" id="id-upload-help">Upload clear JPEG or PNG photos, up to 2 MB per side, with all four corners visible. Use your full name as printed on your ID.</p>
                    <div class="id-preview-grid full" id="id-preview" hidden></div>
                    <div class="field full">
                      <label>
                        <input type="checkbox" id="id-consent">
                        <span id="id-consent-label">I consent to sending my ID photos to Didit for the document check.</span>
                      </label>
                      <p class="hint">eHuli does not retain the uploaded photos. The document check does not activate your account; an administrator still reviews your identity and assignment or ownership.</p>
                    </div>
                    <div class="full">
                      <button type="button" class="btn btn-s" id="check-id">Check ID document</button>
                    </div>
                    <div class="full action-status" id="id-check-result" role="status" aria-live="polite"></div>
                  </div>
                </fieldset>
              </section>
            </div>

            <aside class="card-sub card-b registration-summary">
              <h2 class="form-section-title">Approval &amp; verification</h2>
              <p class="muted">Complete the online ID check when available, then present your identity and vehicle ownership documents to an administrator. Your account and vehicle claim will be reviewed before records are linked.</p>
              <div class="reg-progress" id="reg-progress" aria-live="polite"></div>
              <p class="hint">Submitting this form does not verify your identity or grant access to vehicle records.</p>
              <div class="field-error" id="registration-error" role="alert"></div>
              <div class="divider"></div>
              <button type="submit" id="register-submit" class="btn btn-p block" disabled aria-describedby="registration-status">Submit registration</button>
              <button type="reset" class="btn btn-g block">Clear form</button>
            </aside>
          </div>
        </form>
      </section>
    </main>
  </div>

  <script src="../assets/js/data.js"></script>
  <script src="../assets/js/core.js"></script>
  <script src="../assets/js/register.js"></script>
</body>
</html>
