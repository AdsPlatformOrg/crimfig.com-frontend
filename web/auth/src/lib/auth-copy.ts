import type { Locale } from '../../../../shared/ui/localization/locale';
import type { AuthEntryProblem, PasswordRequirement } from './auth-entry';

export type AuthEntryCopy = {
  signInTitle: string;
  signUpTitle: string;
  signInSubtitle: string;
  signUpSubtitle: string;
  emailLabel: string;
  passwordLabel: string;
  forgotPassword: string;
  signInButton: string;
  signingInButton: string;
  createAccountButton: string;
  creatingAccountButton: string;
  alreadyHaveAccount: string;
  newToCrimFig: string;
  accountCreated: string;
  backToSignIn: string;
  emailMissing: string;
  emailInvalid: string;
  passwordMissing: string;
  newPasswordMissing: string;
  passwordGuidance: string;
  passwordNeeds: string;
  passwordRequirements: Record<PasswordRequirement, string>;
  problems: Record<AuthEntryProblem, string>;
  genericError: string;
};

const EN: AuthEntryCopy = {
  signInTitle: 'Sign in',
  signUpTitle: 'Create account',
  signInSubtitle: 'Welcome back to CrimFig.',
  signUpSubtitle: 'One account for the CrimFig ecosystem.',
  emailLabel: 'Email address',
  passwordLabel: 'Password',
  forgotPassword: 'Forgot password?',
  signInButton: 'Sign in',
  signingInButton: 'Signing in…',
  createAccountButton: 'Create account',
  creatingAccountButton: 'Creating account…',
  alreadyHaveAccount: 'Already have an account?',
  newToCrimFig: 'New to CrimFig?',
  accountCreated: 'Account created. You can sign in now. We are sending you an email. Open the link in it to confirm your address before you add money.',
  backToSignIn: 'Back to sign in',
  emailMissing: 'Enter your email address.',
  emailInvalid: 'Enter a full email address, such as name@example.com.',
  passwordMissing: 'Enter your password.',
  newPasswordMissing: 'Choose a password.',
  passwordGuidance: 'Use at least 8 characters, with an uppercase letter, a lowercase letter, a number and a special character such as ! or #.',
  passwordNeeds: 'Your password still needs: {list}.',
  passwordRequirements: {
    length: 'at least 8 characters',
    tooLong: '128 characters or fewer',
    upper: 'an uppercase letter',
    lower: 'a lowercase letter',
    number: 'a number',
    special: 'a special character, such as ! or #',
  },
  problems: {
    credentials: 'The email address or password is incorrect. Check both and try again, or reset your password.',
    suspended: 'This account is suspended. Contact support.',
    exists: 'An account with this email address already exists. Sign in instead, or use another email address.',
    rejected: 'We could not accept these details. Check your email address and password.',
    limited: 'Too many attempts. Please wait before trying again.',
    unavailable: 'The service is temporarily unavailable. Please try again.',
    unconfirmed: 'This could not be confirmed. Please try again.',
  },
  genericError: 'Unable to connect. Please try again.',
};

const FR: AuthEntryCopy = {
  signInTitle: 'Se connecter',
  signUpTitle: 'Créer un compte',
  signInSubtitle: 'Bon retour sur CrimFig.',
  signUpSubtitle: 'Un seul compte pour l’écosystème CrimFig.',
  emailLabel: 'Adresse e-mail',
  passwordLabel: 'Mot de passe',
  forgotPassword: 'Mot de passe oublié ?',
  signInButton: 'Se connecter',
  signingInButton: 'Connexion…',
  createAccountButton: 'Créer un compte',
  creatingAccountButton: 'Création du compte…',
  alreadyHaveAccount: 'Vous avez déjà un compte ?',
  newToCrimFig: 'Nouveau sur CrimFig ?',
  accountCreated: 'Compte créé. Vous pouvez vous connecter. Nous vous envoyons un e-mail. Ouvrez le lien qu’il contient pour confirmer votre adresse avant d’ajouter de l’argent.',
  backToSignIn: 'Retour à la connexion',
  emailMissing: 'Saisissez votre adresse e-mail.',
  emailInvalid: 'Saisissez une adresse e-mail complète, comme nom@exemple.com.',
  passwordMissing: 'Saisissez votre mot de passe.',
  newPasswordMissing: 'Choisissez un mot de passe.',
  passwordGuidance: 'Utilisez au moins 8 caractères, avec une majuscule, une minuscule, un chiffre et un caractère spécial comme ! ou #.',
  passwordNeeds: 'Il manque à votre mot de passe : {list}.',
  passwordRequirements: {
    length: 'au moins 8 caractères',
    tooLong: 'une longueur de 128 caractères maximum',
    upper: 'une lettre majuscule',
    lower: 'une lettre minuscule',
    number: 'un chiffre',
    special: 'un caractère spécial, comme ! ou #',
  },
  problems: {
    credentials: 'L’adresse e-mail ou le mot de passe est incorrect. Vérifiez les deux et réessayez, ou réinitialisez votre mot de passe.',
    suspended: 'Ce compte est suspendu. Contactez l’assistance.',
    exists: 'Un compte existe déjà avec cette adresse e-mail. Connectez-vous ou utilisez une autre adresse.',
    rejected: 'Ces informations n’ont pas été acceptées. Vérifiez votre adresse e-mail et votre mot de passe.',
    limited: 'Trop de tentatives. Veuillez patienter avant de réessayer.',
    unavailable: 'Le service est temporairement indisponible. Veuillez réessayer.',
    unconfirmed: 'Impossible de confirmer. Veuillez réessayer.',
  },
  genericError: 'Connexion impossible. Veuillez réessayer.',
};

const ES: AuthEntryCopy = {
  signInTitle: 'Iniciar sesión',
  signUpTitle: 'Crear cuenta',
  signInSubtitle: 'Bienvenido de nuevo a CrimFig.',
  signUpSubtitle: 'Una sola cuenta para el ecosistema CrimFig.',
  emailLabel: 'Correo electrónico',
  passwordLabel: 'Contraseña',
  forgotPassword: '¿Olvidaste tu contraseña?',
  signInButton: 'Iniciar sesión',
  signingInButton: 'Iniciando sesión…',
  createAccountButton: 'Crear cuenta',
  creatingAccountButton: 'Creando cuenta…',
  alreadyHaveAccount: '¿Ya tienes una cuenta?',
  newToCrimFig: '¿Nuevo en CrimFig?',
  accountCreated: 'Cuenta creada. Ya puedes iniciar sesión. Te estamos enviando un correo. Abre su enlace para confirmar tu dirección antes de añadir dinero.',
  backToSignIn: 'Volver a iniciar sesión',
  emailMissing: 'Ingresa tu correo electrónico.',
  emailInvalid: 'Ingresa un correo electrónico completo, como nombre@ejemplo.com.',
  passwordMissing: 'Ingresa tu contraseña.',
  newPasswordMissing: 'Elige una contraseña.',
  passwordGuidance: 'Usa al menos 8 caracteres, con una mayúscula, una minúscula, un número y un carácter especial como ! o #.',
  passwordNeeds: 'A tu contraseña le falta: {list}.',
  passwordRequirements: {
    length: 'al menos 8 caracteres',
    tooLong: 'una longitud máxima de 128 caracteres',
    upper: 'una letra mayúscula',
    lower: 'una letra minúscula',
    number: 'un número',
    special: 'un carácter especial, como ! o #',
  },
  problems: {
    credentials: 'El correo electrónico o la contraseña no son correctos. Revisa ambos e inténtalo de nuevo, o restablece tu contraseña.',
    suspended: 'Esta cuenta está suspendida. Contacta con soporte.',
    exists: 'Ya existe una cuenta con este correo electrónico. Inicia sesión o usa otro correo.',
    rejected: 'No pudimos aceptar estos datos. Revisa tu correo electrónico y tu contraseña.',
    limited: 'Demasiados intentos. Espera antes de volver a intentarlo.',
    unavailable: 'El servicio no está disponible temporalmente. Inténtalo de nuevo.',
    unconfirmed: 'No se pudo confirmar. Inténtalo de nuevo.',
  },
  genericError: 'No se pudo conectar. Inténtalo de nuevo.',
};

const AUTH_ENTRY_COPY: Partial<Record<Locale, AuthEntryCopy>> = {
  en: EN,
  fr: FR,
  es: ES,
};

export function getAuthEntryCopy(locale: Locale): AuthEntryCopy {
  return AUTH_ENTRY_COPY[locale] ?? EN;
}

export type ForgotPasswordCopy = {
  title: string;
  subtitle: string;
  emailLabel: string;
  emailPlaceholder: string;
  sentMessage: string;
  backToSignIn: string;
  sending: string;
  sendLink: string;
};

const FORGOT_PASSWORD_COPY: Partial<Record<Locale, ForgotPasswordCopy>> = {
  en: {
    title: 'Reset Password',
    subtitle: 'Enter your email to receive a password reset link',
    emailLabel: 'EMAIL ADDRESS',
    emailPlaceholder: 'name@example.com',
    sentMessage: 'If an account with this email exists, a password reset link has been sent. Please check your inbox.',
    backToSignIn: 'Back to Sign In',
    sending: 'Sending Link...',
    sendLink: 'Send Reset Link',
  },
  fr: {
    title: 'Réinitialiser le mot de passe',
    subtitle: 'Saisissez votre e-mail pour recevoir un lien de réinitialisation',
    emailLabel: 'ADRESSE E-MAIL',
    emailPlaceholder: 'nom@exemple.com',
    sentMessage: 'Si un compte existe avec cet e-mail, un lien de réinitialisation a été envoyé. Veuillez vérifier votre boîte de réception.',
    backToSignIn: 'Retour à la connexion',
    sending: 'Envoi du lien...',
    sendLink: 'Envoyer le lien',
  },
  es: {
    title: 'Restablecer contraseña',
    subtitle: 'Ingresa tu correo para recibir un enlace de restablecimiento',
    emailLabel: 'CORREO ELECTRÓNICO',
    emailPlaceholder: 'nombre@ejemplo.com',
    sentMessage: 'Si existe una cuenta con este correo, se ha enviado un enlace de restablecimiento. Revisa tu bandeja de entrada.',
    backToSignIn: 'Volver a iniciar sesión',
    sending: 'Enviando enlace...',
    sendLink: 'Enviar enlace',
  },
};

export function getForgotPasswordCopy(locale: Locale): ForgotPasswordCopy {
  return FORGOT_PASSWORD_COPY[locale] ?? FORGOT_PASSWORD_COPY.en!;
}

export type MfaChallengeCopy = Record<'title' | 'subtitle' | 'codeLabel' | 'codeHelp' | 'enterCode' | 'verify' | 'verifying' | 'loading' | 'expiredError' | 'lostAccess' | 'lostHelp' | 'requestReset' | 'resetRequested' | 'backToSignIn'
  | 'emailSubtitle' | 'emailCodeLabel' | 'emailCodeHelp' | 'emailEnterCode' | 'emailSending' | 'emailSent' | 'emailSend' | 'emailResend' | 'useEmail' | 'useApp', string>;

const MFA_CHALLENGE_COPY: Partial<Record<Locale, MfaChallengeCopy>> = {
  en: {
    title: 'Enter your sign-in code',
    subtitle: 'Open your authenticator app and enter the code for CrimFig.',
    codeLabel: 'Sign-in code',
    codeHelp: 'Use the 6-digit code from your app, or one of your 8-character backup codes.',
    enterCode: 'Enter a 6-digit code or an 8-character backup code.',
    verify: 'Continue',
    verifying: 'Checking…',
    loading: 'Loading…',
    expiredError: 'Your sign-in expired. Sign in again.',
    lostAccess: 'I can’t use my authenticator app',
    lostHelp: 'Use a backup code if you have one. Otherwise ask for a reset. An administrator will check it is you first. After a reset, you must wait 48 hours before you can approve withdrawals.',
    requestReset: 'Ask for a reset',
    resetRequested: 'Your request was sent. An administrator will check it is you before the reset.',
    backToSignIn: 'Back to sign in',
    emailSubtitle: 'Enter the 6-digit code we emailed you.',
    emailCodeLabel: '6-digit code',
    emailCodeHelp: 'It can take a minute to arrive. Check your spam folder too.',
    emailEnterCode: 'Enter the 6-digit code from the email.',
    emailSending: 'Sending your code…',
    emailSent: 'We sent a code to {email}.',
    emailSend: 'Send me a code',
    emailResend: 'Send a new code',
    useEmail: 'Email me a code instead',
    useApp: 'Use my authenticator app instead',
  },
  fr: {
    title: 'Saisissez votre code de connexion',
    subtitle: 'Ouvrez votre application d’authentification et saisissez le code pour CrimFig.',
    codeLabel: 'Code de connexion',
    codeHelp: 'Utilisez le code à 6 chiffres de votre application ou l’un de vos codes de secours à 8 caractères.',
    enterCode: 'Saisissez un code à 6 chiffres ou un code de secours à 8 caractères.',
    verify: 'Continuer',
    verifying: 'Vérification…',
    loading: 'Chargement…',
    expiredError: 'Votre connexion a expiré. Connectez-vous à nouveau.',
    lostAccess: 'Je ne peux pas utiliser mon application',
    lostHelp: 'Utilisez un code de secours si vous en avez un. Sinon, demandez une réinitialisation. Un administrateur vérifiera d’abord votre identité. Ensuite, vous devrez attendre 48 heures avant de pouvoir approuver des retraits.',
    requestReset: 'Demander une réinitialisation',
    resetRequested: 'Votre demande a été envoyée. Un administrateur vérifiera votre identité avant la réinitialisation.',
    backToSignIn: 'Retour à la connexion',
    emailSubtitle: 'Saisissez le code à 6 chiffres envoyé par e-mail.',
    emailCodeLabel: 'Code à 6 chiffres',
    emailCodeHelp: 'La réception peut prendre une minute. Vérifiez aussi vos courriers indésirables.',
    emailEnterCode: 'Saisissez le code à 6 chiffres reçu par e-mail.',
    emailSending: 'Envoi de votre code…',
    emailSent: 'Nous avons envoyé un code à {email}.',
    emailSend: 'M’envoyer un code',
    emailResend: 'Envoyer un nouveau code',
    useEmail: 'Recevoir un code par e-mail',
    useApp: 'Utiliser mon application d’authentification',
  },
  es: {
    title: 'Ingresa tu código de acceso',
    subtitle: 'Abre tu aplicación de autenticación e ingresa el código de CrimFig.',
    codeLabel: 'Código de acceso',
    codeHelp: 'Usa el código de 6 dígitos de tu aplicación o uno de tus códigos de respaldo de 8 caracteres.',
    enterCode: 'Ingresa un código de 6 dígitos o un código de respaldo de 8 caracteres.',
    verify: 'Continuar',
    verifying: 'Comprobando…',
    loading: 'Cargando…',
    expiredError: 'Tu inicio de sesión expiró. Inicia sesión de nuevo.',
    lostAccess: 'No puedo usar mi aplicación de autenticación',
    lostHelp: 'Usa un código de respaldo si tienes uno. Si no, pide un restablecimiento. Un administrador comprobará primero que eres tú. Después, debes esperar 48 horas para poder aprobar retiros.',
    requestReset: 'Pedir un restablecimiento',
    resetRequested: 'Tu solicitud fue enviada. Un administrador comprobará que eres tú antes del restablecimiento.',
    backToSignIn: 'Volver a iniciar sesión',
    emailSubtitle: 'Ingresa el código de 6 dígitos que te enviamos por correo.',
    emailCodeLabel: 'Código de 6 dígitos',
    emailCodeHelp: 'Puede tardar un minuto en llegar. Revisa también el correo no deseado.',
    emailEnterCode: 'Ingresa el código de 6 dígitos del correo.',
    emailSending: 'Enviando tu código…',
    emailSent: 'Enviamos un código a {email}.',
    emailSend: 'Enviarme un código',
    emailResend: 'Enviar un código nuevo',
    useEmail: 'Recibir un código por correo',
    useApp: 'Usar mi aplicación de autenticación',
  },
};

export type MfaProblemCopy = Record<'expired' | 'code' | 'password' | 'limited' | 'exists' | 'restart' | 'unavailable'
  | 'emailCode' | 'emailWait' | 'emailLimit' | 'emailNotSent' | 'emailUnavailable', string>;

const MFA_PROBLEM_COPY: Partial<Record<Locale, MfaProblemCopy>> = {
  en: {
    expired: 'Your session expired. Sign in again.',
    code: 'That code was not accepted. Wait for a new code and try again.',
    password: 'That password was not accepted.',
    limited: 'Too many attempts. Wait 15 minutes, then try again.',
    exists: 'Two-step sign-in is already on. Refresh this page.',
    restart: 'Setup expired. Start again.',
    unavailable: 'This could not be confirmed. Please try again.',
    emailCode: 'That code is wrong or has expired. Use the newest email, or send a new code.',
    emailWait: 'Wait a minute before asking for another code.',
    emailLimit: 'You asked for too many codes. Wait 15 minutes, then try again.',
    emailNotSent: 'We could not send your code. Wait a minute, then try again.',
    emailUnavailable: 'This account cannot use an emailed code. Sign in again.',
  },
  fr: {
    expired: 'Votre session a expiré. Connectez-vous à nouveau.',
    code: 'Ce code n’a pas été accepté. Attendez un nouveau code et réessayez.',
    password: 'Ce mot de passe n’a pas été accepté.',
    limited: 'Trop de tentatives. Attendez 15 minutes, puis réessayez.',
    exists: 'La connexion en deux étapes est déjà activée. Actualisez cette page.',
    restart: 'La configuration a expiré. Recommencez.',
    unavailable: 'Impossible de confirmer. Veuillez réessayer.',
    emailCode: 'Ce code est incorrect ou a expiré. Utilisez l’e-mail le plus récent ou envoyez un nouveau code.',
    emailWait: 'Attendez une minute avant de demander un autre code.',
    emailLimit: 'Vous avez demandé trop de codes. Attendez 15 minutes, puis réessayez.',
    emailNotSent: 'Nous n’avons pas pu envoyer votre code. Attendez une minute, puis réessayez.',
    emailUnavailable: 'Ce compte ne peut pas utiliser un code par e-mail. Connectez-vous à nouveau.',
  },
  es: {
    expired: 'Tu sesión expiró. Inicia sesión de nuevo.',
    code: 'Ese código no fue aceptado. Espera un código nuevo e inténtalo otra vez.',
    password: 'Esa contraseña no fue aceptada.',
    limited: 'Demasiados intentos. Espera 15 minutos e inténtalo de nuevo.',
    exists: 'La verificación en dos pasos ya está activada. Actualiza esta página.',
    restart: 'La configuración expiró. Empieza de nuevo.',
    unavailable: 'No se pudo confirmar. Inténtalo de nuevo.',
    emailCode: 'Ese código es incorrecto o ha caducado. Usa el correo más reciente o envía un código nuevo.',
    emailWait: 'Espera un minuto antes de pedir otro código.',
    emailLimit: 'Pediste demasiados códigos. Espera 15 minutos e inténtalo de nuevo.',
    emailNotSent: 'No pudimos enviar tu código. Espera un minuto e inténtalo de nuevo.',
    emailUnavailable: 'Esta cuenta no puede usar un código por correo. Inicia sesión de nuevo.',
  },
};

export type MfaSettingsCopy = Record<'loading' | 'retry' | 'on' | 'off' | 'notAvailable' | 'codesLeft' | 'approvalsFrom' | 'setUp' | 'turnOff' | 'password' | 'next' | 'cancel' | 'working' | 'scan' | 'qrAlt' | 'manual' | 'code' | 'codeHelp' | 'confirm' | 'turnedOn' | 'saveCodes' | 'backupCodes' | 'savedCheck' | 'done' | 'offWarning' | 'offCodeHelp', string>;

const MFA_SETTINGS_COPY: Partial<Record<Locale, MfaSettingsCopy>> = {
  en: {
    loading: 'Loading…',
    retry: 'Try again',
    on: 'Two-step sign-in is on.',
    off: 'Two-step sign-in is off.',
    notAvailable: 'You do not need an authenticator app. Only CrimFig administrators use one.',
    codesLeft: 'Backup codes left: {count}',
    approvalsFrom: 'You can approve withdrawals with this app from',
    setUp: 'Set up',
    turnOff: 'Turn off',
    password: 'Your password',
    next: 'Next',
    cancel: 'Cancel',
    working: 'Please wait…',
    scan: 'Scan this code with your authenticator app.',
    qrAlt: 'Setup code for your authenticator app',
    manual: 'Can’t scan it? Enter this key in the app:',
    code: 'Code from the app',
    codeHelp: 'Enter the 6-digit code the app shows now.',
    confirm: 'Turn on',
    turnedOn: 'Two-step sign-in is on.',
    saveCodes: 'Save these backup codes now. Each one signs you in once if you lose your app. We will not show them again.',
    backupCodes: 'Backup codes',
    savedCheck: 'I saved my backup codes',
    done: 'Done',
    offWarning: 'Your account will be protected by your password only, and you will not be able to approve withdrawals.',
    offCodeHelp: 'Enter a 6-digit code or a backup code.',
  },
  fr: {
    loading: 'Chargement…',
    retry: 'Réessayer',
    on: 'La connexion en deux étapes est activée.',
    off: 'La connexion en deux étapes est désactivée.',
    notAvailable: 'Vous n’avez pas besoin d’une application d’authentification. Seuls les administrateurs de CrimFig en utilisent une.',
    codesLeft: 'Codes de secours restants : {count}',
    approvalsFrom: 'Vous pourrez approuver des retraits avec cette application à partir du',
    setUp: 'Configurer',
    turnOff: 'Désactiver',
    password: 'Votre mot de passe',
    next: 'Suivant',
    cancel: 'Annuler',
    working: 'Veuillez patienter…',
    scan: 'Scannez ce code avec votre application d’authentification.',
    qrAlt: 'Code de configuration pour votre application d’authentification',
    manual: 'Impossible de le scanner ? Saisissez cette clé dans l’application :',
    code: 'Code de l’application',
    codeHelp: 'Saisissez le code à 6 chiffres affiché dans l’application.',
    confirm: 'Activer',
    turnedOn: 'La connexion en deux étapes est activée.',
    saveCodes: 'Enregistrez ces codes de secours maintenant. Chacun permet une seule connexion si vous perdez votre application. Ils ne seront plus affichés.',
    backupCodes: 'Codes de secours',
    savedCheck: 'J’ai enregistré mes codes de secours',
    done: 'Terminé',
    offWarning: 'Votre compte sera protégé uniquement par votre mot de passe et vous ne pourrez plus approuver de retraits.',
    offCodeHelp: 'Saisissez un code à 6 chiffres ou un code de secours.',
  },
  es: {
    loading: 'Cargando…',
    retry: 'Reintentar',
    on: 'La verificación en dos pasos está activada.',
    off: 'La verificación en dos pasos está desactivada.',
    notAvailable: 'No necesitas una aplicación de autenticación. Solo la usan los administradores de CrimFig.',
    codesLeft: 'Códigos de respaldo restantes: {count}',
    approvalsFrom: 'Podrás aprobar retiros con esta aplicación a partir del',
    setUp: 'Configurar',
    turnOff: 'Desactivar',
    password: 'Tu contraseña',
    next: 'Siguiente',
    cancel: 'Cancelar',
    working: 'Espera…',
    scan: 'Escanea este código con tu aplicación de autenticación.',
    qrAlt: 'Código de configuración para tu aplicación de autenticación',
    manual: '¿No puedes escanearlo? Ingresa esta clave en la aplicación:',
    code: 'Código de la aplicación',
    codeHelp: 'Ingresa el código de 6 dígitos que muestra la aplicación.',
    confirm: 'Activar',
    turnedOn: 'La verificación en dos pasos está activada.',
    saveCodes: 'Guarda estos códigos de respaldo ahora. Cada uno permite iniciar sesión una vez si pierdes tu aplicación. No los volveremos a mostrar.',
    backupCodes: 'Códigos de respaldo',
    savedCheck: 'Guardé mis códigos de respaldo',
    done: 'Listo',
    offWarning: 'Tu cuenta estará protegida solo por tu contraseña y no podrás aprobar retiros.',
    offCodeHelp: 'Ingresa un código de 6 dígitos o un código de respaldo.',
  },
};

export function getMfaProblemCopy(locale: Locale): MfaProblemCopy {
  return MFA_PROBLEM_COPY[locale] ?? MFA_PROBLEM_COPY.en!;
}

export function getMfaSettingsCopy(locale: Locale): MfaSettingsCopy {
  return MFA_SETTINGS_COPY[locale] ?? MFA_SETTINGS_COPY.en!;
}

export function getMfaChallengeCopy(locale: Locale): MfaChallengeCopy {
  return MFA_CHALLENGE_COPY[locale] ?? MFA_CHALLENGE_COPY.en!;
}

export type ResetPasswordCopy = {
  title: string;
  subtitle: string;
  mismatchError: string;
  missingTokenError: string;
  failedError: string;
  successMessage: string;
  signInNow: string;
  newPasswordLabel: string;
};

const RESET_PASSWORD_COPY: Partial<Record<Locale, ResetPasswordCopy>> = {
  en: {
    title: 'Create New Password',
    subtitle: 'Set a secure password for your CrimFig account',
    mismatchError: 'Passwords do not match',
    missingTokenError: 'Missing or invalid reset token. Please request a new link.',
    failedError: 'Password reset failed',
    successMessage: 'Your password has been reset successfully. You can now log in with your new credentials.',
    signInNow: 'Sign In Now',
    newPasswordLabel: 'NEW PASSWORD',
  },
  fr: {
    title: 'Créer un nouveau mot de passe',
    subtitle: 'Définissez un mot de passe sécurisé pour votre compte CrimFig',
    mismatchError: 'Les mots de passe ne correspondent pas',
    missingTokenError: 'Jeton de réinitialisation manquant ou invalide. Veuillez demander un nouveau lien.',
    failedError: 'Échec de la réinitialisation du mot de passe',
    successMessage: 'Votre mot de passe a été réinitialisé avec succès. Vous pouvez maintenant vous connecter.',
    signInNow: 'Se connecter',
    newPasswordLabel: 'NOUVEAU MOT DE PASSE',
  },
  es: {
    title: 'Crear nueva contraseña',
    subtitle: 'Establece una contraseña segura para tu cuenta de CrimFig',
    mismatchError: 'Las contraseñas no coinciden',
    missingTokenError: 'Token de restablecimiento faltante o no válido. Solicita un nuevo enlace.',
    failedError: 'Error al restablecer la contraseña',
    successMessage: 'Tu contraseña se ha restablecido correctamente. Ya puedes iniciar sesión.',
    signInNow: 'Iniciar sesión',
    newPasswordLabel: 'NUEVA CONTRASEÑA',
  },
};

export function getResetPasswordCopy(locale: Locale): ResetPasswordCopy {
  return RESET_PASSWORD_COPY[locale] ?? RESET_PASSWORD_COPY.en!;
}

export type VerifyEmailCopy = Record<'title' | 'verifying' | 'missingToken' | 'confirmed' | 'invalid' | 'failed' | 'tryAgain' | 'sendLink' | 'sending'
  | 'sent' | 'wait' | 'limit' | 'signin' | 'error' | 'continue' | 'signInButton', string>;

const VERIFY_EMAIL_COPY: Partial<Record<Locale, VerifyEmailCopy>> = {
  en: {
    title: 'Confirm your email',
    verifying: 'Confirming your email…',
    missingToken: 'Open the link in the email we sent you. If you cannot find it, sign in and ask for a new one.',
    confirmed: 'Your email is confirmed. You can now add money and run ads.',
    invalid: 'This link has expired or does not work. Ask for a new one below.',
    failed: 'We could not check this link. Check your connection and try again.',
    tryAgain: 'Try again',
    sendLink: 'Send a new link',
    sending: 'Sending…',
    sent: 'A new link is on its way to your email. It should arrive within a few minutes and works for 24 hours.',
    wait: 'We sent a link less than a minute ago. Check your email, then try again if it has not arrived.',
    limit: 'You have asked for several links. Use the newest one, or try again in an hour.',
    signin: 'Sign in first, then ask for a new link.',
    error: 'We could not send a new link. Please try again.',
    continue: 'Continue',
    signInButton: 'Sign in',
  },
  fr: {
    title: 'Confirmez votre e-mail',
    verifying: 'Confirmation de votre e-mail…',
    missingToken: 'Ouvrez le lien dans l’e-mail que nous vous avons envoyé. Si vous ne le trouvez pas, connectez-vous et demandez-en un nouveau.',
    confirmed: 'Votre e-mail est confirmé. Vous pouvez maintenant ajouter de l’argent et diffuser des annonces.',
    invalid: 'Ce lien a expiré ou ne fonctionne pas. Demandez-en un nouveau ci-dessous.',
    failed: 'Nous n’avons pas pu vérifier ce lien. Vérifiez votre connexion et réessayez.',
    tryAgain: 'Réessayer',
    sendLink: 'Envoyer un nouveau lien',
    sending: 'Envoi…',
    sent: 'Un nouveau lien est en route vers votre e-mail. Il devrait arriver dans quelques minutes et fonctionne pendant 24 heures.',
    wait: 'Nous avons envoyé un lien il y a moins d’une minute. Consultez vos e-mails, puis réessayez s’il n’est pas arrivé.',
    limit: 'Vous avez demandé plusieurs liens. Utilisez le plus récent ou réessayez dans une heure.',
    signin: 'Connectez-vous d’abord, puis demandez un nouveau lien.',
    error: 'Nous n’avons pas pu envoyer de nouveau lien. Veuillez réessayer.',
    continue: 'Continuer',
    signInButton: 'Se connecter',
  },
  es: {
    title: 'Confirma tu correo',
    verifying: 'Confirmando tu correo…',
    missingToken: 'Abre el enlace del correo que te enviamos. Si no lo encuentras, inicia sesión y pide uno nuevo.',
    confirmed: 'Tu correo está confirmado. Ya puedes añadir dinero y mostrar anuncios.',
    invalid: 'Este enlace ha caducado o no funciona. Pide uno nuevo abajo.',
    failed: 'No pudimos comprobar este enlace. Revisa tu conexión e inténtalo de nuevo.',
    tryAgain: 'Intentar de nuevo',
    sendLink: 'Enviar un nuevo enlace',
    sending: 'Enviando…',
    sent: 'Un nuevo enlace está en camino a tu correo. Debería llegar en unos minutos y funciona durante 24 horas.',
    wait: 'Enviamos un enlace hace menos de un minuto. Revisa tu correo y vuelve a intentarlo si no ha llegado.',
    limit: 'Has pedido varios enlaces. Usa el más reciente o inténtalo de nuevo en una hora.',
    signin: 'Inicia sesión primero y después pide un nuevo enlace.',
    error: 'No pudimos enviar un nuevo enlace. Inténtalo de nuevo.',
    continue: 'Continuar',
    signInButton: 'Iniciar sesión',
  },
};

export function getVerifyEmailCopy(locale: Locale): VerifyEmailCopy {
  return VERIFY_EMAIL_COPY[locale] ?? VERIFY_EMAIL_COPY.en!;
}

export type AuthDashboardCopy = {
  eyebrow: string;
  title: string;
  subtitle: string;
  ssoTitle: string;
  ssoBadge: string;
  ssoDesc: string;
  ssoLink: string;
  mfaTitle: string;
  mfaSub: string;
  mfaDesc: string;
  mfaLink: string;
  comingSoon: string;
  appsTitle: string;
  appsSub: string;
};

const AUTH_DASHBOARD_COPY: Partial<Record<Locale, AuthDashboardCopy>> = {
  en: {
    eyebrow: 'Account Management & Security',
    title: 'Security Dashboard',
    subtitle: 'Manage your single sign-on identity, active sessions, password controls, and connected CrimFig portals.',
    ssoTitle: 'Zero-Trust SSO',
    ssoBadge: 'Active & Guarded',
    ssoDesc: 'Your session is verified with high-entropy cryptographic token rotation and client fingerprint checks.',
    ssoLink: 'Review Active Devices →',
    mfaTitle: 'Two-Factor (2FA)',
    mfaSub: 'Authenticator App',
    mfaDesc: 'Self-service authenticator enrollment is currently disabled while two-factor setup is finalized.',
    mfaLink: 'Review Security Settings →',
    comingSoon: 'Coming soon',
    appsTitle: 'Connected Apps',
    appsSub: 'Single Identity',
  },
  fr: {
    eyebrow: 'Gestion du compte et sécurité',
    title: 'Tableau de bord de sécurité',
    subtitle: 'Gérez votre identité SSO, vos sessions actives, votre mot de passe et vos portails CrimFig connectés.',
    ssoTitle: 'SSO Zero-Trust',
    ssoBadge: 'Actif et protégé',
    ssoDesc: 'Votre session est vérifiée par rotation cryptographique de jetons et contrôle d’empreinte client.',
    ssoLink: 'Voir les appareils actifs →',
    mfaTitle: 'Double facteur (2FA)',
    mfaSub: 'Application d’authentification',
    mfaDesc: 'L’inscription autonome à l’application d’authentification est temporairement désactivée pendant sa finalisation.',
    mfaLink: 'Voir les paramètres de sécurité →',
    comingSoon: 'Bientôt disponible',
    appsTitle: 'Applications connectées',
    appsSub: 'Identité unique',
  },
  es: {
    eyebrow: 'Gestión de cuenta y seguridad',
    title: 'Panel de seguridad',
    subtitle: 'Administra tu identidad de inicio de sesión único, sesiones activas, contraseña y portales CrimFig conectados.',
    ssoTitle: 'SSO Zero-Trust',
    ssoBadge: 'Activo y protegido',
    ssoDesc: 'Tu sesión se verifica con rotación criptográfica de tokens y comprobaciones de huella del cliente.',
    ssoLink: 'Revisar dispositivos activos →',
    mfaTitle: 'Doble factor (2FA)',
    mfaSub: 'Aplicación autenticadora',
    mfaDesc: 'El registro de autenticación en dos pasos está deshabilitado temporalmente mientras se finaliza su configuración.',
    mfaLink: 'Revisar ajustes de seguridad →',
    comingSoon: 'Próximamente',
    appsTitle: 'Aplicaciones conectadas',
    appsSub: 'Identidad única',
  },
};

export function getAuthDashboardCopy(locale: Locale): AuthDashboardCopy {
  return AUTH_DASHBOARD_COPY[locale] ?? AUTH_DASHBOARD_COPY.en!;
}

export type ConnectedAppsCopy = {
  eyebrow: string;
  title: string;
  subtitle: string;
  connectedBadge: string;
  adsTitle: string;
  adsDesc: string;
  adsLaunch: string;
  billingTitle: string;
  billingDesc: string;
  billingLaunch: string;
};

const CONNECTED_APPS_COPY: Partial<Record<Locale, ConnectedAppsCopy>> = {
  en: {
    eyebrow: 'Single Sign-On Integrations',
    title: 'Connected Portals & Authorized Apps',
    subtitle: 'Manage OAuth2 clients, API keys, and first-party CrimFig ecosystem portals linked to your identity.',
    connectedBadge: 'Connected',
    adsTitle: 'CrimFig Ads & Publishing',
    adsDesc: 'Full access to advertiser campaigns, creative assets, and publisher ad spaces.',
    adsLaunch: 'Launch Ads Portal',
    billingTitle: 'Billing & Escrow',
    billingDesc: 'Manage wallet funding, bank payouts, subscription renewals, and publisher milestones.',
    billingLaunch: 'Launch Billing Portal',
  },
  fr: {
    eyebrow: 'Intégrations SSO',
    title: 'Portails connectés et applications autorisées',
    subtitle: 'Gérez les clients OAuth2, clés API et portails CrimFig liés à votre identité.',
    connectedBadge: 'Connecté',
    adsTitle: 'CrimFig Ads & Publishing',
    adsDesc: 'Accès complet aux campagnes publicitaires, créations et espaces éditeurs.',
    adsLaunch: 'Ouvrir le portail Ads',
    billingTitle: 'Facturation et séquestre',
    billingDesc: 'Gérez le financement du portefeuille, les virements bancaires et les renouvellements.',
    billingLaunch: 'Ouvrir le portail Facturation',
  },
  es: {
    eyebrow: 'Integraciones SSO',
    title: 'Portales conectados y aplicaciones autorizadas',
    subtitle: 'Administra clientes OAuth2, claves API y portales de CrimFig vinculados a tu identidad.',
    connectedBadge: 'Conectado',
    adsTitle: 'CrimFig Ads & Publishing',
    adsDesc: 'Acceso completo a campañas de anunciantes, creatividades y espacios de editores.',
    adsLaunch: 'Abrir portal de Ads',
    billingTitle: 'Facturación y depósito',
    billingDesc: 'Administra fondos de billetera, pagos bancarios y renovaciones de suscripción.',
    billingLaunch: 'Abrir portal de Facturación',
  },
};

export function getConnectedAppsCopy(locale: Locale): ConnectedAppsCopy {
  return CONNECTED_APPS_COPY[locale] ?? CONNECTED_APPS_COPY.en!;
}

export type SessionsCopy = {
  eyebrow: string;
  title: string;
  subtitle: string;
  currentBrowser: string;
  thisDevice: string;
  activeNow: string;
  sessionDesc: string;
  remoteTitle: string;
  remoteDesc: string;
  signOutAll: string;
  comingSoon: string;
};

const SESSIONS_COPY: Partial<Record<Locale, SessionsCopy>> = {
  en: {
    eyebrow: 'Device Security',
    title: 'Active Session Security',
    subtitle: 'Review the active browser protection currently securing your CrimFig account.',
    currentBrowser: 'Current Web Browser',
    thisDevice: 'This Device',
    activeNow: 'Authenticated • Active Now',
    sessionDesc: 'Protected by rotating cryptographically signed JWT access tokens and secure HTTP-only refresh cookies.',
    remoteTitle: 'Remote Session Invalidation',
    remoteDesc: 'Device-by-device session listing and remote sign-out across other browsers are currently disabled and coming soon.',
    signOutAll: 'Sign Out All Other Sessions — Coming soon',
    comingSoon: 'Coming soon',
  },
  fr: {
    eyebrow: 'Sécurité des appareils',
    title: 'Sécurité de session active',
    subtitle: 'Consultez la protection navigateur qui sécurise actuellement votre compte CrimFig.',
    currentBrowser: 'Navigateur web actuel',
    thisDevice: 'Cet appareil',
    activeNow: 'Authentifié • Actif maintenant',
    sessionDesc: 'Protégé par des jetons d’accès JWT signés à rotation et des cookies de rafraîchissement HTTP-only sécurisés.',
    remoteTitle: 'Invalidation de session à distance',
    remoteDesc: 'La liste par appareil et la déconnexion à distance des autres navigateurs sont désactivées et bientôt disponibles.',
    signOutAll: 'Déconnecter toutes les autres sessions — Bientôt disponible',
    comingSoon: 'Bientôt disponible',
  },
  es: {
    eyebrow: 'Seguridad del dispositivo',
    title: 'Seguridad de sesión activa',
    subtitle: 'Revisa la protección de navegador que resguarda actualmente tu cuenta de CrimFig.',
    currentBrowser: 'Navegador web actual',
    thisDevice: 'Este dispositivo',
    activeNow: 'Autenticado • Activo ahora',
    sessionDesc: 'Protegido por tokens de acceso JWT firmados con rotación y cookies de actualización HTTP-only seguras.',
    remoteTitle: 'Invalidación remota de sesiones',
    remoteDesc: 'El listado por dispositivo y el cierre remoto en otros navegadores están deshabilitados y llegarán próximamente.',
    signOutAll: 'Cerrar sesión en los demás dispositivos — Próximamente',
    comingSoon: 'Próximamente',
  },
};

export function getSessionsCopy(locale: Locale): SessionsCopy {
  return SESSIONS_COPY[locale] ?? SESSIONS_COPY.en!;
}

export type OrganizationCopy = {
  eyebrow: string;
  title: string;
  subtitle: string;
  workspaceTitle: string;
  activeSeat: string;
  inviteTeammate: string;
  workspaceDesc: string;
  comingSoon: string;
  orgComingSoonNote: string;
};

const ORGANIZATION_COPY: Partial<Record<Locale, OrganizationCopy>> = {
  en: {
    eyebrow: 'Team & Governance',
    title: 'Organization & Team Members',
    subtitle: 'Shared team workspaces and member invitations for CrimFig accounts.',
    workspaceTitle: 'Personal Workspace',
    activeSeat: 'Team invitations coming soon',
    inviteTeammate: 'Invite Teammate — Coming soon',
    workspaceDesc: 'Role-based teammate management across advertiser campaigns, reviews, and publisher properties is being finalized.',
    comingSoon: 'Coming soon',
    orgComingSoonNote: 'Team workspace creation and member invitations are currently disabled and coming soon.',
  },
  fr: {
    eyebrow: 'Équipe et gouvernance',
    title: 'Organisation et membres de l’équipe',
    subtitle: 'Espaces d’équipe partagés et invitations pour vos comptes CrimFig.',
    workspaceTitle: 'Espace personnel',
    activeSeat: 'Invitations d’équipe bientôt disponibles',
    inviteTeammate: 'Inviter un membre — Bientôt disponible',
    workspaceDesc: 'La gestion des collaborateurs par rôle sur les campagnes et sites éditeurs est en cours de finalisation.',
    comingSoon: 'Bientôt disponible',
    orgComingSoonNote: 'La création d’espace d’équipe et les invitations sont désactivées et bientôt disponibles.',
  },
  es: {
    eyebrow: 'Equipo y gobernanza',
    title: 'Organización y miembros del equipo',
    subtitle: 'Espacios compartidos e invitaciones de equipo para tus cuentas de CrimFig.',
    workspaceTitle: 'Espacio personal',
    activeSeat: 'Invitaciones de equipo próximamente',
    inviteTeammate: 'Invitar compañero — Próximamente',
    workspaceDesc: 'La administración de colaboradores por rol para campañas y propiedades está en preparación.',
    comingSoon: 'Próximamente',
    orgComingSoonNote: 'La creación de espacios de equipo y el envío de invitaciones están deshabilitados y llegarán próximamente.',
  },
};

export function getOrganizationCopy(locale: Locale): OrganizationCopy {
  return ORGANIZATION_COPY[locale] ?? ORGANIZATION_COPY.en!;
}

export type SecuritySettingsCopy = {
  eyebrow: string;
  title: string;
  subtitle: string;
  passwordTitle: string;
  passwordDesc: string;
  changePassword: string;
  mfaTitle: string;
  mfaDesc: string;
};

const SECURITY_SETTINGS_COPY: Partial<Record<Locale, SecuritySettingsCopy>> = {
  en: {
    eyebrow: 'Credentials & Access Controls',
    title: 'Security',
    subtitle: 'Manage your password and two-step sign-in.',
    passwordTitle: 'Account Password',
    passwordDesc: 'Choose a strong, unique password with at least 8 characters, numbers, and symbols.',
    changePassword: 'Change Password',
    mfaTitle: 'Two-step sign-in',
    mfaDesc: 'Administrators enter a code from an authenticator app when they sign in with a password, and to approve withdrawals.',
  },
  fr: {
    eyebrow: 'Identifiants et contrôles d’accès',
    title: 'Sécurité',
    subtitle: 'Gérez votre mot de passe et la connexion en deux étapes.',
    passwordTitle: 'Mot de passe du compte',
    passwordDesc: 'Choisissez un mot de passe fort et unique d’au moins 8 caractères, avec chiffres et symboles.',
    changePassword: 'Changer le mot de passe',
    mfaTitle: 'Connexion en deux étapes',
    mfaDesc: 'Les administrateurs saisissent un code d’une application d’authentification pour se connecter avec un mot de passe et pour approuver les retraits.',
  },
  es: {
    eyebrow: 'Credenciales y controles de acceso',
    title: 'Seguridad',
    subtitle: 'Administra tu contraseña y la verificación en dos pasos.',
    passwordTitle: 'Contraseña de la cuenta',
    passwordDesc: 'Elige una contraseña segura y única con al menos 8 caracteres, números y símbolos.',
    changePassword: 'Cambiar contraseña',
    mfaTitle: 'Verificación en dos pasos',
    mfaDesc: 'Los administradores ingresan un código de una aplicación de autenticación al iniciar sesión con contraseña y para aprobar retiros.',
  },
};

export function getSecuritySettingsCopy(locale: Locale): SecuritySettingsCopy {
  return SECURITY_SETTINGS_COPY[locale] ?? SECURITY_SETTINGS_COPY.en!;
}

export type ProfileCopy = {
  artworkAttribution: string;
  viewFullAttribution: string;
  originalAssetPack: string;
  cc0License: string;
  avatarAttributionTitle: string;
  closeAttribution: string;
  source: string;
  artist: string;
  license: string;
  modifications: string;
  timeZone: Record<'title' | 'help' | 'automatic' | 'save' | 'saving' | 'saved' | 'saveFailed' | 'loading' | 'loadFailed' | 'retry', string>;
};

const PROFILE_COPY: Partial<Record<Locale, ProfileCopy>> = {
  en: {
    artworkAttribution: 'Attribution',
    viewFullAttribution: 'Details',
    originalAssetPack: 'OpenGameArt source',
    cc0License: 'CC0 1.0 license',
    avatarAttributionTitle: 'Avatar artwork attribution',
    closeAttribution: 'Close attribution',
    source: 'Source',
    artist: 'Artist',
    license: 'License',
    modifications: 'Modifications',
    timeZone: {
      title: 'Time zone',
      help: 'Choose the time zone for dates and times in your account. Automatic follows the device you are using.',
      automatic: 'Automatic, this device',
      save: 'Save time zone',
      saving: 'Saving…',
      saved: 'Your time zone has been saved.',
      saveFailed: 'Your time zone could not be saved. Try again.',
      loading: 'Loading your time zone…',
      loadFailed: 'Your time zone could not be loaded.',
      retry: 'Try again',
    },
  },
  fr: {
    artworkAttribution: 'Attribution',
    viewFullAttribution: 'Détails',
    originalAssetPack: 'Source OpenGameArt',
    cc0License: 'Licence CC0 1.0',
    avatarAttributionTitle: 'Attribution de l’illustration d’avatar',
    closeAttribution: 'Fermer l’attribution',
    source: 'Source',
    artist: 'Artiste',
    license: 'Licence',
    modifications: 'Modifications',
    timeZone: {
      title: 'Fuseau horaire',
      help: 'Choisissez le fuseau horaire des dates et heures de votre compte. Le mode automatique suit l’appareil utilisé.',
      automatic: 'Automatique, cet appareil',
      save: 'Enregistrer le fuseau horaire',
      saving: 'Enregistrement…',
      saved: 'Votre fuseau horaire a été enregistré.',
      saveFailed: 'Votre fuseau horaire n’a pas pu être enregistré. Réessayez.',
      loading: 'Chargement de votre fuseau horaire…',
      loadFailed: 'Votre fuseau horaire n’a pas pu être chargé.',
      retry: 'Réessayer',
    },
  },
  es: {
    artworkAttribution: 'Atribución',
    viewFullAttribution: 'Detalles',
    originalAssetPack: 'Fuente OpenGameArt',
    cc0License: 'Licencia CC0 1.0',
    avatarAttributionTitle: 'Atribución de la ilustración del avatar',
    closeAttribution: 'Cerrar atribución',
    source: 'Fuente',
    artist: 'Artista',
    license: 'Licencia',
    modifications: 'Modificaciones',
    timeZone: {
      title: 'Zona horaria',
      help: 'Elige la zona horaria de las fechas y horas de tu cuenta. El modo automático usa la del dispositivo.',
      automatic: 'Automática, este dispositivo',
      save: 'Guardar zona horaria',
      saving: 'Guardando…',
      saved: 'Tu zona horaria se ha guardado.',
      saveFailed: 'No se pudo guardar tu zona horaria. Inténtalo de nuevo.',
      loading: 'Cargando tu zona horaria…',
      loadFailed: 'No se pudo cargar tu zona horaria.',
      retry: 'Reintentar',
    },
  },
};

export function getProfileCopy(locale: Locale): ProfileCopy {
  return PROFILE_COPY[locale] ?? PROFILE_COPY.en!;
}
