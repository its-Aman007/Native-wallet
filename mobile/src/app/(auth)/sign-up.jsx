import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSignUp } from "@clerk/expo/legacy";
import { useRouter } from "expo-router";
import { styles } from "@/assets/styles/auth.styles.js";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../../constants/colors";
import { Image } from "expo-image";

const additionalFieldLabels = {
  first_name: { key: "firstName", label: "First name" },
  last_name: { key: "lastName", label: "Last name" },
  username: { key: "username", label: "Username" },
  phone_number: { key: "phoneNumber", label: "Phone number" },
};

export default function SignUpScreen() {
  const { isLoaded, signUp, setActive } = useSignUp();
  const router = useRouter();

  const [emailAddress, setEmailAddress] = useState("");
  const [password, setPassword] = useState("");
  const [pendingVerification, setPendingVerification] = useState(false);
  const [code, setCode] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [missingFields, setMissingFields] = useState([]);
  const [additionalFieldValues, setAdditionalFieldValues] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);

  const getErrorMessage = (err, fallback) =>
    err?.errors?.[0]?.longMessage ||
    err?.errors?.[0]?.message ||
    err?.message ||
    fallback;

  // Handle submission of sign-up form
  const onSignUpPress = async () => {
    if (!isLoaded || isSubmitting) return;
    const normalizedEmail = emailAddress.trim();
    if (!normalizedEmail || !password) {
      setError("Enter your email address and password.");
      return;
    }

    setError("");
    setNotice("");
    setIsSubmitting(true);
    let accountCreated = false;
    try {
      await signUp.create({
        emailAddress: normalizedEmail,
        password,
      });

      accountCreated = true;
      setPendingVerification(true);
      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      setNotice(
        "Clerk accepted the verification-code request. Check your inbox and spam folder; delivery depends on your Clerk email settings."
      );
    } catch (err) {
      if (err?.errors?.[0]?.code === "form_identifier_exists") {
        setError("That email address is already in use. Please try another.");
      } else {
        setError(getErrorMessage(err, "Unable to send a verification code. Please try again."));
      }
      if (accountCreated) setPendingVerification(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const onResendCodePress = async () => {
    if (!isLoaded || isResending) return;

    setError("");
    setNotice("");
    setIsResending(true);
    try {
      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      setNotice(
        "Clerk accepted the resend request. Check your inbox and spam folder; delivery depends on your Clerk email settings."
      );
    } catch (err) {
      setError(getErrorMessage(err, "Unable to resend the verification code. Please try again."));
    } finally {
      setIsResending(false);
    }
  };

  // Handle submission of verification form
  const onVerifyPress = async () => {
    if (!isLoaded || isSubmitting || emailVerified) return;
    if (!code.trim()) {
      setError("Enter the verification code from your email.");
      return;
    }

    setError("");
    setNotice("");
    setIsSubmitting(true);
    try {
      const signUpAttempt = await signUp.attemptEmailAddressVerification({
        code: code.trim(),
      });

      if (signUpAttempt.status === "complete") {
        if (!signUpAttempt.createdSessionId) {
          throw new Error("Clerk completed sign-up without returning a session. Please sign in.");
        }
        await setActive({ session: signUpAttempt.createdSessionId });
        router.replace("/");
      } else if (signUpAttempt.verifications?.emailAddress?.status === "verified") {
        setEmailVerified(true);
        setMissingFields(signUpAttempt.missingFields);
        if (signUpAttempt.missingFields.length === 0) {
          const completedSignUp = await signUp.update({ password });
          if (completedSignUp.status === "complete") {
            if (!completedSignUp.createdSessionId) {
              throw new Error("Clerk completed sign-up without returning a session. Please sign in.");
            }
            await setActive({ session: completedSignUp.createdSessionId });
            router.replace("/");
          } else {
            setMissingFields(completedSignUp.missingFields);
            setNotice(
              completedSignUp.missingFields.length
                ? `Your email is verified. Complete these required sign-up fields: ${completedSignUp.missingFields.join(", ")}.`
                : "Your email is verified, but Clerk still requires additional sign-up information."
            );
          }
        } else {
          setNotice(
            `Your email is verified. Complete these required sign-up fields: ${signUpAttempt.missingFields.join(", ")}.`
          );
        }
      } else {
        setError(
          "Clerk could not complete sign-up with this code. Check that the code is current, or request a new one."
        );
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to verify the code. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const onCompleteSignUpPress = async () => {
    if (!isLoaded || isSubmitting) return;

    const updates = { password };
    const unsupportedFields = [];

    for (const field of missingFields) {
      if (field === "email_address") {
        updates.emailAddress = emailAddress.trim();
      } else if (field === "password") {
        updates.password = password;
      } else if (additionalFieldLabels[field]) {
        const { key } = additionalFieldLabels[field];
        const value = additionalFieldValues[key]?.trim();
        if (!value) {
          setError(`Enter your ${additionalFieldLabels[field].label.toLowerCase()}.`);
          return;
        }
        updates[key] = value;
      } else {
        unsupportedFields.push(field);
      }
    }

    if (unsupportedFields.length) {
      setError(
        `This app cannot collect the additional required field(s): ${unsupportedFields.join(", ")}. Update the required fields in your Clerk Dashboard or add them to this sign-up form.`
      );
      return;
    }

    setError("");
    setNotice("");
    setIsSubmitting(true);
    try {
      const signUpAttempt = await signUp.update(updates);
      if (signUpAttempt.status === "complete") {
        if (!signUpAttempt.createdSessionId) {
          throw new Error("Clerk completed sign-up without returning a session. Please sign in.");
        }
        await setActive({ session: signUpAttempt.createdSessionId });
        router.replace("/");
      } else {
        setMissingFields(signUpAttempt.missingFields);
        setNotice(
          signUpAttempt.missingFields.length
            ? `Sign-up still requires: ${signUpAttempt.missingFields.join(", ")}.`
            : "Clerk still requires additional information before sign-up can be completed."
        );
      }
    } catch (err) {
      setError(getErrorMessage(err, "Unable to complete sign-up. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (pendingVerification) {
    return (
      <View style={styles.verificationContainer}>
        <Text style={styles.verificationTitle}>Verify your email</Text>

        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={20} color={COLORS.expense} />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={() => setError("")}>
              <Ionicons name="close" size={20} color={COLORS.textLight} />
            </TouchableOpacity>
          </View>
        ) : null}
        {notice ? <Text style={styles.footerText}>{notice}</Text> : null}
        {emailVerified ? (
          <>
            {missingFields
              .filter((field) => additionalFieldLabels[field])
              .map((field) => {
                const { key, label } = additionalFieldLabels[field];
                return (
                  <TextInput
                    key={field}
                    style={[styles.input, { width: "100%" }]}
                    value={additionalFieldValues[key] || ""}
                    placeholder={`Enter ${label.toLowerCase()}`}
                    placeholderTextColor={COLORS.textLight}
                    onChangeText={(value) =>
                      setAdditionalFieldValues((current) => ({ ...current, [key]: value }))
                    }
                    autoCapitalize={
                      field === "username" || field === "phone_number" ? "none" : "words"
                    }
                    keyboardType={field === "phone_number" ? "phone-pad" : "default"}
                    autoComplete={field === "phone_number" ? "tel" : "off"}
                    editable={isLoaded && !isSubmitting}
                  />
                );
              })}

            <TouchableOpacity
              onPress={onCompleteSignUpPress}
              style={[styles.button, (!isLoaded || isSubmitting) && { opacity: 0.6 }]}
              disabled={!isLoaded || isSubmitting}
            >
              <Text style={styles.buttonText}>
                {!isLoaded ? "Loading..." : isSubmitting ? "Continuing..." : "Continue"}
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <TextInput
              style={[styles.verificationInput, error && styles.errorInput]}
              value={code}
              placeholder="Enter your verification code"
              placeholderTextColor={COLORS.textLight}
              onChangeText={(code) => setCode(code)}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              editable={isLoaded && !isSubmitting}
            />

            <TouchableOpacity
              onPress={onVerifyPress}
              style={[styles.button, (!isLoaded || isSubmitting) && { opacity: 0.6 }]}
              disabled={!isLoaded || isSubmitting}
            >
              <Text style={styles.buttonText}>
                {!isLoaded ? "Loading..." : isSubmitting ? "Verifying..." : "Verify E-mail"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={onResendCodePress}
              disabled={!isLoaded || isResending || isSubmitting}
            >
              <Text style={styles.linkText}>
                {!isLoaded ? "Loading..." : isResending ? "Sending..." : "Resend code"}
              </Text>
            </TouchableOpacity>
          </>
        )}

        {!emailVerified ? (
          <Text style={styles.footerText}>
            Check your spam folder too. Make sure the email address is correct.
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.container}>
        <Image source={require("@/assets/images/revenue-i2.png")} style={styles.illustration} />

        <Text style={styles.title}>Create Account</Text>

        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={20} color={COLORS.expense} />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={() => setError("")}>
              <Ionicons name="close" size={20} color={COLORS.textLight} />
            </TouchableOpacity>
          </View>
        ) : null}
        {notice ? <Text style={styles.footerText}>{notice}</Text> : null}

        <TextInput
          style={[styles.input, error && styles.errorInput]}
          autoCapitalize="none"
          value={emailAddress}
          placeholderTextColor={COLORS.textLight}
          placeholder="Enter email"
          onChangeText={(email) => setEmailAddress(email)}
          keyboardType="email-address"
          autoComplete="email"
          editable={isLoaded && !isSubmitting}
        />

        <TextInput
          style={[styles.input, error && styles.errorInput]}
          value={password}
          placeholder="Enter password"
          placeholderTextColor={COLORS.textLight}
          secureTextEntry={true}
          onChangeText={(password) => setPassword(password)}
          editable={isLoaded && !isSubmitting}
        />

        <TouchableOpacity
          style={[styles.button, (!isLoaded || isSubmitting) && { opacity: 0.6 }]}
          onPress={onSignUpPress}
          disabled={!isLoaded || isSubmitting}
        >
          <Text style={styles.buttonText}>
            {!isLoaded ? "Loading..." : isSubmitting ? "Sending code..." : "Sign Up"}
          </Text>
        </TouchableOpacity>

        <View style={styles.footerContainer}>
          <Text style={styles.footerText}>Already have an account?</Text>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.linkText}>Sign in</Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}