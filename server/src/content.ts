import { z } from "zod";
import npcsJson from "../../shared/npcs.json" with { type: "json" };
import storyJson from "../../shared/story.json" with { type: "json" };

const traitSchema = z.enum(["discernment", "craftsmanship", "innovationStewardship"]);
const npcSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  displayName: z.string().min(1),
  role: z.string().min(1),
  linkedRepo: z.string().min(1),
  externalUrl: z.string().url(),
  personaSummary: z.string().min(1),
  entryNodeId: z.string().min(1),
  traitWeights: z.partialRecord(traitSchema, z.number())
});
const choiceSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  nextNodeId: z.string().min(1),
  traitChanges: z.partialRecord(traitSchema, z.number())
});
const nodeSchema = z.object({
  npcId: z.string().min(1),
  text: z.string().min(1),
  choices: z.array(choiceSchema)
});

export type Npc = z.infer<typeof npcSchema>;
export type StoryChoice = z.infer<typeof choiceSchema>;
export type StoryNode = z.infer<typeof nodeSchema>;
export type Trait = z.infer<typeof traitSchema>;

const npcList = z.array(npcSchema).parse(npcsJson);
export const npcs = new Map(npcList.map((npc) => [npc.id, npc]));
export const story = new Map(
  Object.entries(storyJson).map(([id, value]) => [id, nodeSchema.parse(value)])
);

for (const npc of npcs.values()) {
  if (!story.has(npc.entryNodeId)) throw new Error(`Unknown entry node ${npc.entryNodeId} for ${npc.id}`);
}
for (const [nodeId, node] of story) {
  if (!npcs.has(node.npcId)) throw new Error(`Unknown NPC ${node.npcId} in ${nodeId}`);
  const choiceIds = new Set<string>();
  for (const choice of node.choices) {
    if (!story.has(choice.nextNodeId)) throw new Error(`Unknown transition ${choice.nextNodeId} in ${nodeId}`);
    if (choiceIds.has(choice.id)) throw new Error(`Duplicate choice ${choice.id} in ${nodeId}`);
    if (story.get(choice.nextNodeId)?.npcId !== node.npcId) {
      throw new Error(`Cross-NPC transition from ${nodeId} to ${choice.nextNodeId}`);
    }
    choiceIds.add(choice.id);
  }
}

export { traitSchema };
