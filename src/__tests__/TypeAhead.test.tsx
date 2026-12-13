import "@testing-library/jest-dom/extend-expect";
import { fireEvent, render } from "@testing-library/react";
import { axe, toHaveNoViolations } from "jest-axe";
import React from "react";
import TreeView, { flattenTree } from "..";
import { INode, NodeId } from "../TreeView/types";

expect.extend(toHaveNoViolations);

const data = flattenTree({
  name: "",
  children: [
    { name: "Fruits", children: [{ name: "Avocados" }, { name: "Bananas" }] },
    { name: "Drinks", children: [{ name: "Tea" }] },
    { name: "Vegetables" },
  ],
});
const id = (name: string) => (data.find((n) => n.name === name) as INode).id;

const Tree = ({ expandedIds }: { expandedIds?: NodeId[] }) => (
  <TreeView
    data={data}
    aria-label="Groceries"
    expandedIds={expandedIds}
    nodeRenderer={({
      element,
      getNodeProps,
    }: {
      element: INode;
      getNodeProps: () => object;
    }) => <div {...getNodeProps()}>{element.name}</div>}
  />
);

const getNode = (container: HTMLElement, name: string) =>
  Array.from(container.querySelectorAll("[role=treeitem]")).find((n) =>
    n.textContent?.startsWith(name)
  ) as HTMLElement;

describe("type-ahead", () => {
  test("moves focus to the next node starting with the typed character", () => {
    const { container } = render(<Tree />);
    getNode(container, "Fruits").focus();
    fireEvent.keyDown(getNode(container, "Fruits"), { key: "v" });
    expect(getNode(container, "Vegetables")).toHaveFocus();
    expect(getNode(container, "Vegetables")).toHaveAttribute("tabindex", "0");
    expect(getNode(container, "Fruits")).toHaveAttribute("tabindex", "-1");
  });

  test("wraps around to the first node", () => {
    const { container } = render(<Tree />);
    getNode(container, "Fruits").focus();
    fireEvent.keyDown(getNode(container, "Fruits"), { key: "End" });
    expect(getNode(container, "Vegetables")).toHaveFocus();
    fireEvent.keyDown(getNode(container, "Vegetables"), { key: "f" });
    expect(getNode(container, "Fruits")).toHaveFocus();
  });

  test.each([
    ["metaKey", { metaKey: true }],
    ["altKey", { altKey: true }],
    ["ctrlKey", { ctrlKey: true }],
  ])("ignores shortcuts that use %s", (_, modifier) => {
    const { container } = render(<Tree />);
    getNode(container, "Fruits").focus();
    fireEvent.keyDown(getNode(container, "Fruits"), { key: "v", ...modifier });
    expect(getNode(container, "Fruits")).toHaveFocus();
    expect(getNode(container, "Fruits")).toHaveAttribute("tabindex", "0");
  });

  test("still searches when Ctrl and Alt are both pressed (AltGr)", () => {
    const { container } = render(<Tree />);
    getNode(container, "Fruits").focus();
    fireEvent.keyDown(getNode(container, "Fruits"), {
      key: "v",
      ctrlKey: true,
      altKey: true,
    });
    expect(getNode(container, "Vegetables")).toHaveFocus();
  });

  test("does not hang when the tabbable node is hidden inside a collapsed branch", () => {
    const { container, rerender } = render(
      <Tree expandedIds={[id("Fruits")]} />
    );
    getNode(container, "Fruits").focus();
    fireEvent.keyDown(getNode(container, "Fruits"), { key: "ArrowDown" });
    expect(getNode(container, "Avocados")).toHaveFocus();
    rerender(<Tree expandedIds={[]} />);
    expect(
      container.querySelector("[role=treeitem][aria-expanded=true]")
    ).toBeNull();
    // no match for "z" anywhere: must return instead of looping forever
    fireEvent.keyDown(container.querySelector("ul") as HTMLElement, {
      key: "z",
    });
    // a match elsewhere still moves focus
    fireEvent.keyDown(container.querySelector("ul") as HTMLElement, {
      key: "v",
    });
    expect(getNode(container, "Vegetables")).toHaveAttribute("tabindex", "0");
  });

  test("has no axe violations", async () => {
    const { container } = render(<Tree />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
