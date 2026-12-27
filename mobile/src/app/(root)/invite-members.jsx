import { useAuth } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { requestPermissionsAsync } from "expo-contacts";
import { presentContactPickerAsync } from "expo-contacts/legacy";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Share,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { COLORS } from "../../../constants/colors";
import { apiRequest } from "../../../services/api";

export default function InviteMembersScreen() {
  const { getToken } = useAuth();
  const { groupId, groupName, inviteCode } = useLocalSearchParams();
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [busyContact, setBusyContact] = useState("");

  async function chooseContact() {
    setLoadingContacts(true);
    try {
      const permission = await requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Contacts permission",
          "Allow contacts access to choose a person. You can still share the group code."
        );
        return;
      }
      const contact = await presentContactPickerAsync();
      if (!contact) return;

      const name = contact.name ||
        [contact.firstName, contact.lastName].filter(Boolean).join(" ") ||
        "Selected contact";
      const phone = contact.phoneNumbers?.find((item) => item.number?.trim())?.number?.trim();
      const email = contact.emails?.find((item) => item.email?.trim())?.email?.trim();
      const selectedContact = { id: contact.id, name };

      if (!phone && !email) {
        Alert.alert("No contact details", "Choose a contact with a phone number or email address.");
        return;
      }

      if (phone && email) {
        Alert.alert(
          `Add ${name}`,
          "Choose which verified contact detail to use.",
          [
            { text: "Phone", onPress: () => invite(selectedContact, "phone", phone) },
            { text: "Email", onPress: () => invite(selectedContact, "email", email) },
            { text: "Cancel", style: "cancel" },
          ]
        );
      } else {
        await invite(selectedContact, phone ? "phone" : "email", phone || email);
      }
    } catch (error) {
      Alert.alert("Could not choose contact", error.message);
    } finally {
      setLoadingContacts(false);
    }
  }

  function shareCode() {
    Share.share({
      message: `Join my Native Wallet split group "${String(groupName || "Split bill")}" with invitation code ${String(inviteCode || "")}. Open Native Wallet > Split > Join with invitation code.`,
    }).catch((error) => Alert.alert("Could not share invitation", error.message));
  }

  async function invite(contact, type, value) {
    const contactKey = `${contact.id}:${type}:${value}`;
    setBusyContact(contactKey);
    try {
      const result = await apiRequest(getToken, `/split/groups/${groupId}/invites`, {
        method: "POST",
        body: JSON.stringify({ contactType: type, contactValue: value }),
      });
      Alert.alert(
        "Added to group",
        `${result.member.displayName} was added. ${
          result.notification === "sent"
            ? "A push notification was queued."
            : "The invitation is saved in their Native Wallet notifications."
        }`
      );
    } catch (error) {
      if (error.status === 404 && !error.message.startsWith("No Native Wallet account has this verified contact")) {
        Alert.alert(
          "Backend update required",
          "Contact invitations are not available on the deployed API yet. Share the group code for now, or deploy the latest backend.",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Share code", onPress: shareCode },
          ]
        );
      } else if (error.message.startsWith("No Native Wallet account has this verified contact")) {
        Alert.alert(
          "Share a group invitation",
          "This contact is not registered with this verified email or phone. Share the group code so they can join.",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Share code", onPress: shareCode },
          ]
        );
      } else {
        Alert.alert("Could not add contact", error.message);
      }
    } finally {
      setBusyContact("");
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.back} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Add people</Text>
          <Text style={styles.subtitle}>{String(groupName || "Split group")}</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.shareCard} onPress={shareCode}>
        <View style={styles.shareIcon}><Ionicons name="share-social-outline" size={20} color={COLORS.primary} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.shareTitle}>Share invitation code</Text>
          <Text style={styles.shareSubtitle}>{String(inviteCode || "Code unavailable")}</Text>
        </View>
        <Ionicons name="chevron-forward" size={19} color={COLORS.textLight} />
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.contactButton}
        onPress={chooseContact}
        disabled={loadingContacts || !!busyContact}
      >
        {loadingContacts
          ? <ActivityIndicator color={COLORS.white} />
          : <Ionicons name="people-outline" size={19} color={COLORS.white} />}
        <Text style={styles.contactButtonText}>{loadingContacts ? "Opening contacts..." : "Choose user from contacts"}</Text>
      </TouchableOpacity>

      <View style={styles.pickerHint}>
        <Ionicons name="phone-portrait-outline" size={28} color={COLORS.textLight} />
        <Text style={styles.pickerHintText}>Your device’s contact picker will open so you can choose one person.</Text>
      </View>
      <Text style={styles.privacy}>Only the selected phone number or email is checked against verified Native Wallet accounts.</Text>
    </View>
  );
}

const styles = {
  container: { flex: 1, backgroundColor: COLORS.background, paddingTop: 12 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 18, marginBottom: 14 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.card, alignItems: "center", justifyContent: "center", marginRight: 12 },
  title: { color: COLORS.text, fontSize: 22, fontWeight: "700" },
  subtitle: { color: COLORS.textLight, fontSize: 12, marginTop: 3 },
  shareCard: { flexDirection: "row", alignItems: "center", marginHorizontal: 18, padding: 13, borderRadius: 15, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card, marginBottom: 12 },
  shareIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center", marginRight: 10 },
  shareTitle: { color: COLORS.text, fontSize: 13, fontWeight: "700" },
  shareSubtitle: { color: COLORS.textLight, fontSize: 12, marginTop: 3 },
  contactButton: { height: 48, marginHorizontal: 18, borderRadius: 13, backgroundColor: COLORS.primary, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  contactButtonText: { color: COLORS.white, fontWeight: "700" },
  pickerHint: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 36 },
  pickerHintText: { color: COLORS.textLight, fontSize: 13, textAlign: "center", marginTop: 10, lineHeight: 19 },
  privacy: { color: COLORS.textLight, fontSize: 10, textAlign: "center", paddingHorizontal: 22, paddingVertical: 10 },
};
