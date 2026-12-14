import { ControlButton, ControlInput } from "@hydris/ui/controls";
import { FieldError } from "@hydris/ui/field";
import { toast } from "@hydris/ui/lib/sonner";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";

import { errorMessage } from "../../../../../lib/api/error-message";
import { createYouTubeCamera } from "../../../../../lib/api/use-entity-mutation";
import { usePlacement } from "../../../placement-context";
import { mapEngineActions } from "../../../store/map-engine-store";
import { toYouTubeCameraUrl } from "../../layout/embed-providers";

export function AddYouTubeCameraView({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [adding, setAdding] = useState(false);
  const { enterPlacement, canPlace } = usePlacement();
  const url = toYouTubeCameraUrl(link);

  const addCamera = async () => {
    if (!name.trim() || !url || adding) return;

    setAdding(true);

    try {
      // starts at the map center, so it is on the map even if placement is cancelled
      const camera = await createYouTubeCamera(name.trim(), url, mapEngineActions.getView());
      toast.success("Camera added");
      onClose();

      if (canPlace) enterPlacement(camera);
    } catch (err) {
      toast.error(errorMessage(err) || "Failed to add camera");
    } finally {
      setAdding(false);
    }
  };

  return (
    <ScrollView
      className="flex-1"
      contentContainerClassName="gap-4 px-4 py-3"
      keyboardShouldPersistTaps="handled"
    >
      <View className="gap-1.5">
        <Text className="text-foreground font-sans-medium text-sm">Name</Text>
        <ControlInput
          value={name}
          onChangeText={setName}
          placeholder="e.g. Marienplatz"
          autoComplete="off"
          accessibilityLabel="Name"
        />
      </View>
      <View className="gap-1.5">
        <Text className="text-foreground font-sans-medium text-sm">YouTube link or embed code</Text>
        <ControlInput
          value={link}
          onChangeText={setLink}
          placeholder="https://www.youtube.com/watch?v=..."
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          onSubmitEditing={() => void addCamera()}
          accessibilityLabel="YouTube link or embed code"
        />
        {link.trim() && !url ? <FieldError>Not a YouTube video link</FieldError> : null}
      </View>
      <ControlButton
        label="Add camera"
        onPress={() => void addCamera()}
        disabled={!name.trim() || !url || adding}
        loading={adding}
        variant="success"
        size="lg"
        fullWidth
      />
    </ScrollView>
  );
}
