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
  <title>Personnel registration &middot; eHuli</title>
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
        <a href="ehuli.php?role=personnel" class="brand-ehuli">
          <img src="../assets/images/ehuli-logo.webp" alt="eHuli home" class="brand-logo-img reg-logo-img">
        </a>
        <div class="row wrap">
          <button type="button" class="tb-btn theme-btn-portal" id="reg-theme-btn" data-theme-toggle="web"></button>
          <a href="onboarding.php?role=lto" class="btn btn-g" id="reg-onboarding-link">Onboarding guide</a>
          <a href="ehuli.php?role=personnel" class="btn btn-g" id="back-to-signin">Back to sign in</a>
        </div>
      </header>

      <section class="reg-card" aria-labelledby="registration-title">
        <div class="reg-head">
          <div>
            <h1 id="registration-title">Personnel registration</h1>
            <p>Provide your contact details and agency assignment for personnel registration</p>
          </div>
        </div>

        <form id="registration-form" data-registration="personnel" aria-describedby="registration-status">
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
                    <label for="badge">Badge number / employee ID *</label>
                    <input class="input mono" id="badge" name="badge" type="text" placeholder="Badge or employee ID" required>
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
                <h2 class="form-section-title" id="assignment-title">Agency assignment</h2>
                <div class="form-grid">
                  <div class="field">
                    <label for="agency">Agency *</label>
                    <select class="select" id="agency" name="agency">
                      <option value="LTO">LTO</option>
                      <option value="PNP">PNP</option>
                    </select>
                  </div>
                  <div class="field">
                    <label for="municipality">Municipality *</label>
                    <select class="select" id="municipality" name="municipality" required>
                      <option value="">Select municipality</option>
                    </select>
                  </div>
                  <div class="field full">
                    <label for="position">Position / designation *</label>
                    <input class="input" id="position" name="position" type="text" placeholder="Position or designation" required>
                  </div>
                  <div class="field full">
                    <label for="pnp-unit">Assigned office / station / unit (optional)</label>
                    <input class="input" id="pnp-unit" name="pnp-unit" type="text" placeholder="e.g. LTO San Jose DO, Antique PHPT, or Sibalom MPS Traffic Unit" maxlength="120">
                  </div>
                  <div class="field" id="deputation-no-field" hidden>
                    <label for="deputation-no">LTO Deputation Order # (optional, PNP/HPG)</label>
                    <input class="input mono" id="deputation-no" name="deputation-no" type="text" placeholder="Leave blank if Municipal TCT/OVR only" maxlength="64">
                  </div>
                  <div class="field" id="deputation-exp-field" hidden>
                    <label for="deputation-expiry">LTO Deputation expiry date</label>
                    <input class="input mono" id="deputation-expiry" name="deputation-expiry" type="date">
                  </div>
                  <p class="hint full" id="deputation-hint" hidden>Under RA 4136 Sec. 29/62 and DILG directives, only LTO-deputized PNP/HPG personnel may issue TOP/e-TOP. Non-deputized municipal police issue local TCT/OVR tickets without physical license confiscation.</p>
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
                        <option value="identity_card">Government identity card</option>
                        <option value="driving_license">LTO driver's license</option>
                        <option value="passport">Passport</option>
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
              <p class="muted">An administrator must confirm your agency assignment and official identification before activating your personnel account.</p>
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
