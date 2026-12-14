import { create } from "@bufbuild/protobuf";
import { EntityChangeResponseSchema, GetLocalNodeResponseSchema } from "@projectqai/proto/world";
import type { Meta, StoryObj } from "@storybook/react-native-web-vite";
import { expect, fn, mocked, userEvent, waitFor } from "storybook/test";

import { worldClient } from "../../../../../lib/api/world-client";
import { paletteView } from "../../../../../storybook/palette-view";
import { placementFrom } from "../../../../../storybook/providers";
import type { PlacementContextValue } from "../../../placement-context";
import { AddYouTubeCameraView } from "./add-youtube-camera-view";

type Args = { onClose: () => void; enterPlacement: PlacementContextValue["enterPlacement"] };

const meta = {
  title: "Core/Aware/Command palette/Views/AddYouTubeCameraView",
  render: ({ onClose }) => <AddYouTubeCameraView onClose={onClose} />,
  args: { onClose: fn(), enterPlacement: fn() },
  decorators: [placementFrom<Args>(), paletteView()],
} satisfies Meta<Args>;

export default meta;

type Story = StoryObj<typeof meta>;

export const AddsAndPlacesCamera: Story = {
  beforeEach: () => {
    mocked(worldClient.getLocalNode).mockResolvedValue(
      create(GetLocalNodeResponseSchema, { nodeId: "node-1" }),
    );
    mocked(worldClient.push).mockResolvedValue(
      create(EntityChangeResponseSchema, { accepted: true }),
    );
  },
  play: async ({ args, canvas }) => {
    await userEvent.type(canvas.getByLabelText("Name"), "Marienplatz");
    await userEvent.type(
      canvas.getByLabelText("YouTube link or embed code"),
      "https://www.youtube.com/watch?v=VAS9A0LRGHA",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Add camera" }));
    await waitFor(() =>
      expect(args.enterPlacement).toHaveBeenCalledWith(
        expect.objectContaining({ label: "Marienplatz" }),
      ),
    );
    await expect(args.onClose).toHaveBeenCalledOnce();
  },
};

export const RejectsOtherLinks: Story = {
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByLabelText("Name"), "Cam");
    await userEvent.type(
      canvas.getByLabelText("YouTube link or embed code"),
      "https://example.com/cam",
    );
    await expect(canvas.getByRole("alert")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Add camera" })).toBeDisabled();
  },
};
