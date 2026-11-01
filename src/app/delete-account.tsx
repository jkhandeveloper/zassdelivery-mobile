import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import * as React from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/components/providers";
import { RequireAuth } from "@/components/shared/role-guard";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Body, Card, Heading } from "@/components/ui/primitives";
import { toast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api-client";
import { userApi } from "@/lib/api/users";

const CONFIRMATION = "DELETE";

/**
 * Deleting an account from inside the app, which both stores require.
 *
 * At the root rather than in a role group, so customers, businesses and riders
 * all reach the same screen. Asks for a typed word rather than the password:
 * there is no way to reset a forgotten one.
 */
function DeleteAccountScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { leaveDeletedAccount } = useAuth();
  const [typed, setTyped] = React.useState("");

  const remove = useMutation({
    mutationFn: () => userApi.deleteAccount(typed.trim()),
    onSuccess: (result) => {
      toast.success(result.message);
      leaveDeletedAccount();
    },
    onError: (error) => {
      toast.error(error instanceof ApiError ? error.message : "Couldn't delete your account.");
    },
  });

  const onDelete = () => {
    Alert.alert("Delete your account?", "This is permanent and cannot be undone.", [
      { text: "Keep my account", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => remove.mutate() },
    ]);
  };

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center gap-1 px-2 py-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          className="p-2"
        >
          <ChevronLeft size={24} color="#75909F" />
        </Pressable>
        <Heading level={3}>Delete account</Heading>
      </View>

      <ScrollView contentContainerClassName="gap-4 px-4 pb-8" keyboardShouldPersistTaps="handled">
        <Card className="gap-2">
          <Heading level={3}>What we delete</Heading>
          <Body muted className="text-[14px]">
            Your name, phone number, email, password, photo, saved addresses, favourites and
            notifications. For riders, your CNIC, licence, documents, bank details and location.
            Any business you own stops appearing and stops taking orders, and its unpaid platform
            fees are cancelled.
          </Body>
        </Card>

        <Card className="gap-2">
          <Heading level={3}>What we keep</Heading>
          <Body muted className="text-[14px]">
            Order and payment records, for accounting, without your name, phone or address. Reviews
            you wrote and support conversations stay under “Deleted user”.
          </Body>
        </Card>

        <Body muted className="text-[14px]">
          Any order in progress has to finish first. This cannot be undone.
        </Body>

        <Field label={`Type ${CONFIRMATION} to confirm`}>
          <Input
            autoCapitalize="characters"
            autoCorrect={false}
            value={typed}
            onChangeText={setTyped}
          />
        </Field>

        <Button
          variant="danger"
          fullWidth
          loading={remove.isPending}
          disabled={typed.trim() !== CONFIRMATION}
          onPress={onDelete}
        >
          Delete my account permanently
        </Button>
      </ScrollView>
    </View>
  );
}

export default function Screen() {
  return (
    <RequireAuth>
      <DeleteAccountScreen />
    </RequireAuth>
  );
}
