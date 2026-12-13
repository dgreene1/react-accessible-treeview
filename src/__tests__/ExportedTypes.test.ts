import { flattenTree, ITreeNode, IFlatMetadata } from "..";

describe("public type exports", () => {
  test("ITreeNode and IFlatMetadata can be used to type data passed to flattenTree", () => {
    type Meta = { color: string };
    const metadata: IFlatMetadata = { color: "red" };
    const tree: ITreeNode<Meta> = {
      name: "",
      children: [{ name: "A", metadata: { color: "red" } }, { name: "B" }],
    };
    const flat = flattenTree<Meta>(tree);
    expect(flat.map((n) => n.name)).toEqual(["", "A", "B"]);
    expect(flat[1].metadata).toEqual(metadata);
  });
});
