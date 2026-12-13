import "@testing-library/jest-dom/extend-expect";
import { fireEvent, render } from "@testing-library/react";
import { axe, toHaveNoViolations } from "jest-axe";
import React from "react";
import TreeView, { flattenTree } from "..";
import { INode } from "../TreeView/types";

expect.extend(toHaveNoViolations);

const folder = {
  name: "",
  children: [
    {
      name: "Fruits",
      children: [{ name: "Avocados" }, { name: "Bananas" }],
    },
    { name: "Drinks", children: [{ name: "Tea" }] },
    { name: "Vegetables" },
  ],
};

const data = flattenTree(folder);

const Tree = ({
  onKeyDown,
}: {
  onKeyDown?: React.KeyboardEventHandler<HTMLUListElement>;
}) => (
  <TreeView
    data={data}
    aria-label="Groceries"
    onKeyDown={onKeyDown}
    nodeRenderer={({
      element,
      getNodeProps,
    }: {
      element: INode;
      getNodeProps: () => object;
    }) => <div {...getNodeProps()}>{element.name}</div>}
  />
);

describe("onKeyDown prop", () => {
  test("is called with the keyboard event", () => {
    const onKeyDown = jest.fn();
    const { queryAllByRole } = render(<Tree onKeyDown={onKeyDown} />);
    const nodes = queryAllByRole("treeitem");
    fireEvent.keyDown(nodes[0], { key: "x" });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(onKeyDown.mock.calls[0][0].key).toBe("x");
  });

  test("does not disable the built-in keyboard navigation", () => {
    const onKeyDown = jest.fn();
    const { queryAllByRole } = render(<Tree onKeyDown={onKeyDown} />);
    const nodes = queryAllByRole("treeitem");
    nodes[0].focus();
    expect(nodes[0]).toHaveFocus();
    expect(nodes[0]).toHaveAttribute("tabindex", "0");
    expect(nodes[1]).toHaveAttribute("tabindex", "-1");

    fireEvent.keyDown(nodes[0], { key: "ArrowDown" });
    expect(nodes[1]).toHaveFocus();
    expect(nodes[1]).toHaveAttribute("tabindex", "0");
    expect(nodes[0]).toHaveAttribute("tabindex", "-1");

    fireEvent.keyDown(nodes[1], { key: "ArrowRight" });
    expect(nodes[1]).toHaveAttribute("aria-expanded", "true");
    expect(onKeyDown).toHaveBeenCalledTimes(2);
  });

  test("skips the built-in handling only for keys the handler prevents", () => {
    const onKeyDown = jest.fn((e: React.KeyboardEvent) => {
      if (e.key === "ArrowDown") e.preventDefault();
    });
    const { queryAllByRole } = render(<Tree onKeyDown={onKeyDown} />);
    const nodes = queryAllByRole("treeitem");
    nodes[0].focus();

    fireEvent.keyDown(nodes[0], { key: "ArrowDown" });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(nodes[0]).toHaveFocus();
    expect(nodes[0]).toHaveAttribute("tabindex", "0");

    fireEvent.keyDown(nodes[0], { key: "End" });
    expect(nodes[2]).toHaveFocus();
    expect(nodes[2]).toHaveAttribute("tabindex", "0");
  });

  test("runs the user handler before the built-in navigation", () => {
    let focusedWhenCalled: Element | null = null;
    const onKeyDown = jest.fn(() => {
      focusedWhenCalled = document.activeElement;
    });
    const { queryAllByRole } = render(<Tree onKeyDown={onKeyDown} />);
    const nodes = queryAllByRole("treeitem");
    nodes[0].focus();
    fireEvent.keyDown(nodes[0], { key: "ArrowDown" });
    expect(focusedWhenCalled).toBe(nodes[0]);
    expect(nodes[1]).toHaveFocus();
  });

  test("still navigates when the event was already prevented by a child", () => {
    const onKeyDown = jest.fn();
    const { queryAllByRole } = render(
      <TreeView
        data={data}
        aria-label="Groceries"
        onKeyDown={onKeyDown}
        nodeRenderer={({ element, getNodeProps }) => (
          <div {...getNodeProps()}>
            <span
              data-testid={`child-${element.name}`}
              onKeyDown={(e) => e.preventDefault()}
            >
              {element.name}
            </span>
          </div>
        )}
      />
    );
    const nodes = queryAllByRole("treeitem");
    nodes[0].focus();
    const child = nodes[0].querySelector("span") as HTMLElement;
    fireEvent.keyDown(child, { key: "ArrowDown" });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(nodes[1]).toHaveFocus();
  });

  test("works when no onKeyDown is provided", () => {
    const { queryAllByRole } = render(<Tree />);
    const nodes = queryAllByRole("treeitem");
    nodes[0].focus();
    fireEvent.keyDown(nodes[0], { key: "ArrowDown" });
    expect(nodes[1]).toHaveFocus();
  });

  test("has no axe violations and exposes the APG tree attributes", async () => {
    const { container, getByRole, queryAllByRole } = render(
      <Tree onKeyDown={jest.fn()} />
    );
    expect(getByRole("tree")).toHaveAttribute("aria-label", "Groceries");
    const nodes = queryAllByRole("treeitem");
    expect(nodes).toHaveLength(3);
    nodes.forEach((node, i) => {
      expect(node).toHaveAttribute("aria-level", "1");
      expect(node).toHaveAttribute("aria-posinset", String(i + 1));
      expect(node).toHaveAttribute("aria-setsize", "3");
    });
    expect(nodes[0]).toHaveAttribute("aria-expanded", "false");
    expect(nodes[2]).not.toHaveAttribute("aria-expanded");
    expect(await axe(container)).toHaveNoViolations();
  });
});
