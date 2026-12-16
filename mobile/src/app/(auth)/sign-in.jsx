import { useSignIn } from "@clerk/expo/legacy";
import { Link, useRouter } from "expo-router";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useState } from "react";
import { styles } from "@/assets/styles/auth.styles.js";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../../constants/colors";

export default function Page() {
  const { signIn, setActive, isLoaded } = useSignIn();
  const router = useRouter();

  const [emailAddress, setEmailAddress] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [verification, setVerification] = useState(null);
  const [verificationCode, setVerificationCode] = useState("");

  const getErrorMessage = (err, fallback) =>
    err?.errors?.[0]?.longMessage ||
    err?.errors?.[0]?.message ||
    err?.message ||
    fallback;

  const activateSession = async (attempt) => {
    if (!attempt.createdSessionId) {
      throw new Error("Clerk completed sign-in without returning a session. Please try again.");
    }

    await setActive({ session: attempt.createdSessionId });
    router.replace("/");
  };

  const beginRequiredVerification = async (attempt) => {
    const stage =
      attempt.status === "needs_second_factor" || attempt.status === "needs_client_trust"
        ? "second"
        : "first";
    const factors =
      stage === "second" ? attempt.supportedSecondFactors : attempt.supportedFirstFactors;
    const supportedStrategies =
      stage === "second"
        ? ["email_code", "phone_code", "totp", "backup_code"]
        : ["email_code", "phone_code"];
    const factor = factors?.find((item) => supportedStrategies.includes(item.strategy));

    if (!factor) {
      const requiredFactors = factors?.map((item) => item.strategy).join(", ");
      setError(
        `Clerk requires ${requiredFactors || "another verification step"}, which this screen can't complete. Enable email-code verification in Clerk or use a supported factor.`
      );
      return;
    }

    if (factor.strategy === "email_code") {
      await signIn[stage === "second" ? "prepareSecondFactor" : "prepareFirstFactor"]({
        strategy: "email_code",
        emailAddressId: factor.emailAddressId,
      });
    } else if (factor.strategy === "phone_code") {
      await signIn[stage === "second" ? "prepareSecondFactor" : "prepareFirstFactor"]({
        strategy: "phone_code",
        phoneNumberId: factor.phoneNumberId,
      });
    }

    const descriptions = {
      email_code: `Enter the code sent to ${factor.safeIdentifier || "your email"}.`,
      phone_code: `Enter the code sent to ${factor.safeIdentifier || "your phone"}.`,
      totp: "Enter the code from your authenticator app.",
      backup_code: "Enter one of your backup codes.",
    };

    setVerification({
      stage,
      strategy: factor.strategy,
      description: descriptions[factor.strategy],
    });
    setVerificationCode("");
    setError("");
  };

  // Handle the submission of the sign-in form
  const onSignInPress = async () => {
    if (!isLoaded || isSubmitting) return;
    const identifier = emailAddress.trim();
    if (!identifier || !password) {
      setError("Enter your email address and password.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const signInAttempt = await signIn.create({
        identifier,
        password,
      });

      if (signInAttempt.status === "complete") {
        await activateSession(signInAttempt);
      } else if (
        signInAttempt.status === "needs_first_factor" ||
        signInAttempt.status === "needs_second_factor" ||
        signInAttempt.status === "needs_client_trust"
      ) {
        await beginRequiredVerification(signInAttempt);
      } else {
        setError(`Clerk could not complete sign-in (status: ${signInAttempt.status || "unknown"}).`);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to sign in. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const onVerifyPress = async () => {
    if (!isLoaded || isSubmitting || !verification) return;
    const code = verificationCode.trim();
    if (!code) {
      setError("Enter the verification code.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    try {
      const params = { strategy: verification.strategy, code };
      const attempt =
        verification.stage === "second"
          ? await signIn.attemptSecondFactor(params)
          : await signIn.attemptFirstFactor(params);

      if (attempt.status === "complete") {
        await activateSession(attempt);
      } else if (
        attempt.status === "needs_second_factor" ||
        attempt.status === "needs_client_trust"
      ) {
        await beginRequiredVerification(attempt);
      } else {
        setError(`Verification is incomplete (status: ${attempt.status || "unknown"}).`);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to verify sign-in. Check the code and try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetVerification = () => {
    setVerification(null);
    setVerificationCode("");
    setError("");
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.container}>
        <Image source={require("@/assets/images/revenue-i4.png")} style={styles.illustration} />
        <Text style={styles.title}>Welcome Back</Text>

        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={20} color={COLORS.expense} />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={() => setError("")}>
              <Ionicons name="close" size={20} color={COLORS.textLight} />
            </TouchableOpacity>
          </View>
        ) : null}

        {verification ? (
          <>
            <Text style={styles.verificationTitle}>Verify your sign-in</Text>
            <Text style={styles.footerText}>{verification.description}</Text>
            <TextInput
              style={[styles.verificationInput, error && styles.errorInput]}
              value={verificationCode}
              placeholder="Enter verification code"
              placeholderTextColor={COLORS.textLight}
              onChangeText={setVerificationCode}
              autoCapitalize="none"
              keyboardType={verification.strategy === "backup_code" ? "default" : "number-pad"}
              autoComplete="one-time-code"
              editable={isLoaded && !isSubmitting}
            />
            <TouchableOpacity
              style={[styles.button, (!isLoaded || isSubmitting) && { opacity: 0.6 }]}
              onPress={onVerifyPress}
              disabled={!isLoaded || isSubmitting}
            >
              <Text style={styles.buttonText}>
                {!isLoaded ? "Loading..." : isSubmitting ? "Verifying..." : "Verify and Sign In"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={resetVerification} disabled={isSubmitting}>
              <Text style={styles.linkText}>Back to sign in</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <TextInput
              style={[styles.input, error && styles.errorInput]}
              autoCapitalize="none"
              value={emailAddress}
              placeholder="Enter email"
              placeholderTextColor={COLORS.textLight}
              onChangeText={setEmailAddress}
              keyboardType="email-address"
              autoComplete="email"
              editable={isLoaded && !isSubmitting}
            />

            <TextInput
              style={[styles.input, error && styles.errorInput]}
              value={password}
              placeholder="Enter password"
              placeholderTextColor={COLORS.textLight}
              secureTextEntry
              onChangeText={setPassword}
              editable={isLoaded && !isSubmitting}
            />

            <TouchableOpacity
              style={[styles.button, (!isLoaded || isSubmitting) && { opacity: 0.6 }]}
              onPress={onSignInPress}
              disabled={!isLoaded || isSubmitting}
            >
              <Text style={styles.buttonText}>
                {!isLoaded ? "Loading..." : isSubmitting ? "Signing in..." : "Sign In"}
              </Text>
            </TouchableOpacity>
          </>
        )}

        <View style={styles.footerContainer}>
          <Text style={styles.footerText}>Don&apos;t have an account?</Text>

          <Link href="/sign-up" asChild>
            <TouchableOpacity>
              <Text style={styles.linkText}>Sign up</Text>
            </TouchableOpacity>
          </Link>
        </View>
        {!verification ? (
          <Link href="/forgot-password" asChild>
            <TouchableOpacity style={{ alignSelf: "center", marginTop: 16 }}>
              <Text style={styles.linkText}>Forgot password?</Text>
            </TouchableOpacity>
          </Link>
        ) : null}
      </View>
    </KeyboardAvoidingView>
  );
}