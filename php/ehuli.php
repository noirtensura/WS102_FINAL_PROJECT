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
  <meta name="theme-color" content="#0B1528">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <title>eHuli · Traffic Violation Monitoring &amp; Vehicle History — Antique Province</title>
  <meta name="description" content="eHuli is a responsive web-based traffic violation monitoring and vehicle history management system for authorized LTO and PNP personnel and verified vehicle owners in Antique Province.">
  <link rel="icon" type="image/webp" href="../assets/images/ehuli-icon.webp">
  <link rel="apple-touch-icon" href="../assets/images/ehuli-icon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Outfit:wght@500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../assets/css/ehuli.css?v=<?= (int) @filemtime(dirname(__DIR__) . '/assets/css/ehuli.css') ?>">
</head>
<body>
  <div class="land-split">
    <!-- Left Half: Deep Midnight Navy Brand & Inter-Agency Showcase -->
    <section class="ls-hero" aria-label="About eHuli">
      <!-- Animated Midnight Aurora, Tactical Grid Mesh & Floating Telemetry Sparks -->
      <div class="ls-hero-mesh" aria-hidden="true"></div>
      <div class="ls-hero-glow ls-hero-glow-a" aria-hidden="true"></div>
      <div class="ls-hero-glow ls-hero-glow-b" aria-hidden="true"></div>
      <div class="ls-hero-glow ls-hero-glow-c" aria-hidden="true"></div>
      <div class="ls-hero-sparks" aria-hidden="true">
        <span class="ls-spark ls-spark-1"></span>
        <span class="ls-spark ls-spark-2"></span>
        <span class="ls-spark ls-spark-3"></span>
        <span class="ls-spark ls-spark-4"></span>
        <span class="ls-spark ls-spark-5"></span>
        <span class="ls-spark ls-spark-6"></span>
      </div>
      <svg class="ls-road-art" viewBox="0 0 720 820" fill="none" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id="lsPulseBlue" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.15"/>
            <stop offset="50%" stop-color="#7DD3FC" stop-opacity="1"/>
            <stop offset="100%" stop-color="#38BDF8" stop-opacity="0.15"/>
          </linearGradient>
          <linearGradient id="lsPulseAmber" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.15"/>
            <stop offset="50%" stop-color="#FCD34D" stop-opacity="0.95"/>
            <stop offset="100%" stop-color="#F59E0B" stop-opacity="0.15"/>
          </linearGradient>
          <linearGradient id="lsPulseCross" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.15"/>
            <stop offset="50%" stop-color="#93C5FD" stop-opacity="0.95"/>
            <stop offset="100%" stop-color="#38BDF8" stop-opacity="0.15"/>
          </linearGradient>
          <filter id="lsSoftGlow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="3.4" result="blur"/>
            <feMerge>
              <feMergeNode in="blur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>

        <!-- Base Architectural Road & Street-Grid -->
        <g stroke="#93C5FD" stroke-opacity="0.18" stroke-width="1.45">
          <path d="M-20 790 C130 620, 340 490, 740 310" stroke-width="2.2"/>
          <path d="M40 830 C190 655, 395 530, 745 360" stroke-width="1.6"/>
          <path class="ls-road-dash" d="M12 810 C162 638, 368 510, 742 335" stroke-dasharray="14 14" stroke-width="1.9" stroke-opacity="0.38"/>
          <path d="M190 830 L740 500"/>
          <path d="M310 830 L740 572"/>
          <path d="M435 830 L740 646"/>
          <path d="M275 595 L420 745"/>
          <path d="M385 525 L555 700"/>
          <path d="M498 455 L690 650"/>
          <path d="M610 385 L740 520"/>
          <path d="M205 685 L315 805"/>
          <path d="M460 585 L590 715"/>
          <path d="M565 515 L710 662"/>
          <!-- Upper Distant Horizon Arc -->
          <path d="M120 -20 C310 95, 510 145, 740 165" stroke-opacity="0.1" stroke-width="1.2"/>
        </g>

        <!-- Flowing Traffic Light-Trails along Curved Highway & Grid Corridors -->
        <g filter="url(#lsSoftGlow)" stroke-linecap="round">
          <path class="ls-road-pulse ls-pulse-1" pathLength="100" d="M-20 790 C130 620, 340 490, 740 310" stroke="url(#lsPulseBlue)" stroke-width="3.2"/>
          <path class="ls-road-pulse ls-pulse-2" pathLength="100" d="M745 360 C395 530, 190 655, 40 830" stroke="url(#lsPulseAmber)" stroke-width="2.6"/>
          <path class="ls-road-pulse ls-pulse-3" pathLength="100" d="M190 830 L740 500" stroke="url(#lsPulseBlue)" stroke-width="2.4"/>
          <path class="ls-road-pulse ls-pulse-4" pathLength="100" d="M385 525 L555 700" stroke="url(#lsPulseCross)" stroke-width="2.1"/>
          <path class="ls-road-pulse ls-pulse-5" pathLength="100" d="M310 830 L740 572" stroke="url(#lsPulseAmber)" stroke-width="2.1"/>
          <path class="ls-road-pulse ls-pulse-6" pathLength="100" d="M120 -20 C310 95, 510 145, 740 165" stroke="url(#lsPulseBlue)" stroke-width="2"/>
        </g>

        <!-- Monitoring Checkpoint Intersection Nodes -->
        <g class="ls-road-nodes">
          <g class="ls-node ls-node-1">
            <circle class="ls-node-ring" cx="491" cy="459" r="3.2"/>
            <circle class="ls-node-core" cx="491" cy="459" r="2.8"/>
          </g>
          <g class="ls-node ls-node-2">
            <circle class="ls-node-ring" cx="388" cy="711" r="3.2"/>
            <circle class="ls-node-core" cx="388" cy="711" r="2.6"/>
          </g>
          <g class="ls-node ls-node-3">
            <circle class="ls-node-ring" cx="500" cy="644" r="3.2"/>
            <circle class="ls-node-core" cx="500" cy="644" r="2.6"/>
          </g>
          <g class="ls-node ls-node-4">
            <circle class="ls-node-ring" cx="616" cy="575" r="3.2"/>
            <circle class="ls-node-core" cx="616" cy="575" r="2.6"/>
          </g>
        </g>
      </svg>

      <div class="ls-hero-inner">
        <div class="ls-brand-row">
          <div class="ls-brand-logo">
            <img src="../assets/images/ehuli-logo.webp" alt="eHuli" class="login-hero-logo">
          </div>
          <span class="ls-province-pill">
            <span class="ls-prov-dot" aria-hidden="true"></span>
            PROVINCE OF ANTIQUE
          </span>
        </div>

        <div class="ls-hero-copy">
          <h2 class="ls-headline">
            Traffic records, vehicle history, and clearer access for everyone on the road in Antique.
          </h2>

          <div class="ls-agency-card">
            <div class="ls-agency-head">PROVINCE OF ANTIQUE &middot; INTER-AGENCY PORTAL</div>
            <div class="ls-agency-body">
              <div class="ls-emblem-unit" title="Land Transportation Office (LTO) — Antique">
                <div class="ls-emblem-wrap">
                  <img src="../assets/images/Land_Transportation_Office.svg.webp" alt="Land Transportation Office Official Seal">
                </div>
                <div class="ls-emblem-meta">
                  <b>LTO Antique</b>
                  <small>Land Transportation Office</small>
                </div>
              </div>

              <div class="ls-emblem-divider" aria-hidden="true"></div>

              <div class="ls-emblem-unit" title="Philippine National Police (PNP) — Antique">
                <div class="ls-emblem-wrap">
                  <img src="../assets/images/pnp.webp" alt="Philippine National Police Official Seal">
                </div>
                <div class="ls-emblem-meta">
                  <b>PNP Antique</b>
                  <small>Philippine National Police</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Right Half: Clean Minimalist Sign-In Surface -->
    <main class="ls-panel" aria-label="Sign In">
      <div class="ls-top-actions">
        <button type="button" class="tb-btn theme-btn-portal" id="portal-theme-btn" data-theme-toggle="web"></button>
      </div>

      <div class="ls-auth-box" id="auth-panel">
        <div class="ls-auth-head">
          <h1 class="ls-auth-title">Sign In to eHuli</h1>
          <p class="ls-auth-subtitle" id="form-badge">ACCESS YOUR ACCOUNT</p>
        </div>

        <!-- 3-Option Segmented Pill Switcher: Vehicle Owner | LTO Personnel | PNP Personnel -->
        <div class="ls-role-pills" id="role-pill-group" role="group" aria-label="Choose Your Account Type">
          <button type="button" class="ls-role-pill active" data-account="owner" aria-pressed="true">
            <span class="ls-pill-ic" id="pill-ic-owner"></span>
            <span class="ls-pill-txt">Vehicle<br>Owner</span>
          </button>
          <button type="button" class="ls-role-pill" data-account="lto" aria-pressed="false">
            <img src="../assets/images/Land_Transportation_Office.svg.webp" alt="" class="ls-pill-seal">
            <span class="ls-pill-txt">LTO<br>Personnel</span>
          </button>
          <button type="button" class="ls-role-pill" data-account="pnp" aria-pressed="false">
            <img src="../assets/images/pnp.webp" alt="" class="ls-pill-seal">
            <span class="ls-pill-txt">PNP<br>Personnel</span>
          </button>
        </div>

        <!-- Contextual Administrator Mode Banner -->
        <div class="ls-admin-banner" id="admin-mode-bar" hidden>
          <span class="ls-admin-ic" id="admin-ic"></span>
          <div class="grow">
            <b>System Administrator Login</b>
            <small>Restricted to authorized internal administrators.</small>
          </div>
          <button type="button" class="ls-admin-exit" id="exit-admin-btn">Switch</button>
        </div>

        <div id="auth-alert" aria-live="polite"></div>

        <form id="auth-form" aria-describedby="signin-status">
          <p class="service-notice" id="signin-status">Connecting to the sign-in service...</p>

          <div class="ls-field">
            <label for="username-input" id="username-label">Username or Email</label>
            <div class="ls-input-wrap">
              <span class="ls-left-ic" id="u-ic"></span>
              <input type="text" class="ls-input" id="username-input" name="username" placeholder="Enter your username or email" autocomplete="username" required maxlength="190" disabled>
            </div>
          </div>

          <div class="ls-field">
            <label for="password-input">Password</label>
            <div class="ls-input-wrap">
              <span class="ls-left-ic" id="p-ic"></span>
              <input type="password" class="ls-input ls-input-pw" id="password-input" name="password" placeholder="••••••••" autocomplete="current-password" required maxlength="72" disabled>
              <button type="button" class="ls-eye-btn" id="eye-btn" aria-label="Show password"></button>
            </div>
          </div>

          <div class="ls-aux-row">
            <label class="ls-remember">
              <input type="checkbox" id="remember-role">
              <span>Remember me</span>
            </label>
            <button type="button" class="ls-forgot-btn" id="forgot-link">Forgot password?</button>
          </div>

          <button type="submit" class="ls-submit-btn" id="submit-btn" disabled aria-describedby="signin-status">
            <span id="btn-text">Sign In</span>
          </button>
        </form>

        <div class="ls-footer-links">
          <button type="button" class="ls-admin-link" id="admin-toggle-btn">
            <span>System Administrator Login</span>
            <span class="ls-ext-arrow" aria-hidden="true">&#8599;</span>
          </button>

          <div class="ls-register-row" id="bottom-action"></div>

          <p class="ls-footnote">Access is restricted to authorized users.</p>
        </div>
      </div>
    </main>
  </div>

  <script src="../assets/js/data.js"></script>
  <script src="../assets/js/core.js"></script>
  <script src="../assets/js/portal.js"></script>
</body>
</html>
