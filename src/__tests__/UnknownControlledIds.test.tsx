import "@testing-library/jest-dom/extend-expect";
import { fireEvent, render, screen } from "@testing-library/react";
import { axe, toHaveNoViolations } from "jest-axe";
import React from "react";
import TreeView, { flattenTree, ITreeViewProps } from "..";
import { INode, NodeId } from "../TreeView/types";

expect.extend(toHaveNoViolations);

const fruits = {
  id: 10,
  name: "Fruits",
  children: [
    { id: 11, name: "Avocados" },
    { id: 12, name: "Bananas" },
  ],
};
const drinks = { id: 20, name: "Drinks", children: [{ id: 21, name: "Tea" }] };
const vegetables = { id: 30, name: "Vegetables" };

const fullData = flattenTree({
  name: "",
  children: [fruits, drinks, vegetables],
});
const idOf = (name: string) =>
  (fullData.find((n) => n.name === name) as INode).id;

// what the tree looks like after filtering on "Drinks"
const filteredData = flattenTree({ name: "", children: [drinks] });

const MISSING = 9999;

const Tree = (props: Partial<ITreeViewProps> & { data: INode[] }) => (
  <TreeView
    aria-label="Groceries"
    nodeRenderer={({
      element,
      getNodeProps,
    }: {
      element: INode;
      getNodeProps: () => object;
    }) => <div {...getNodeProps()}>{element.name}</div>}
    {...props}
  />
);

describe("controlled ids that do not exist in data", () => {
  test("expandedIds with an unknown id on mount", () => {
    const onExpand = jest.fn();
    render(
      <Tree
        data={fullData}
        expandedIds={[MISSING, idOf("Fruits")]}
        onExpand={onExpand}
        onLoadData={jest.fn()}
      />
    );
    expect(
      screen.getByText("Fruits").closest("[role=treeitem]")
    ).toHaveAttribute("aria-expanded", "true");
  });

  test("selectedIds with an unknown id on mount", () => {
    const onSelect = jest.fn();
    const onNodeSelect = jest.fn();
    render(
      <Tree
        data={fullData}
        multiSelect
        propagateSelect
        propagateSelectUpwards
        selectedIds={[MISSING, idOf("Vegetables")]}
        onSelect={onSelect}
        onNodeSelect={onNodeSelect}
      />
    );
    expect(screen.getByText("Vegetables")).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(onSelect).not.toHaveBeenCalledWith(
      expect.objectContaining({ element: undefined })
    );
  });

  test("filtering data and expandedIds together does not crash", () => {
    const onExpand = jest.fn();
    const onLoadData = jest.fn();
    const { rerender } = render(
      <Tree
        data={fullData}
        expandedIds={[idOf("Fruits"), idOf("Drinks")]}
        onExpand={onExpand}
        onLoadData={onLoadData}
      />
    );
    rerender(
      <Tree
        data={filteredData}
        expandedIds={[idOf("Drinks")]}
        onExpand={onExpand}
        onLoadData={onLoadData}
      />
    );
    expect(screen.queryByText("Fruits")).toBeNull();
    expect(onExpand).not.toHaveBeenCalledWith(
      expect.objectContaining({ element: undefined })
    );
    expect(
      screen.getByText("Drinks").closest("[role=treeitem]")
    ).toHaveAttribute("aria-expanded", "true");
    // the removed node must not come back expanded once it is in data again
    rerender(
      <Tree
        data={fullData}
        expandedIds={[idOf("Drinks")]}
        onExpand={onExpand}
      />
    );
    expect(
      screen.getByText("Fruits").closest("[role=treeitem]")
    ).toHaveAttribute("aria-expanded", "false");
  });

  test("filtering data while expandedIds still lists removed nodes does not crash", () => {
    const { rerender } = render(
      <Tree data={fullData} expandedIds={[idOf("Fruits"), idOf("Drinks")]} />
    );
    rerender(
      <Tree
        data={filteredData}
        expandedIds={[idOf("Fruits"), idOf("Drinks")]}
      />
    );
    expect(screen.queryByText("Fruits")).toBeNull();
    rerender(<Tree data={filteredData} expandedIds={[]} />);
    expect(
      screen.getByText("Drinks").closest("[role=treeitem]")
    ).toHaveAttribute("aria-expanded", "false");
  });

  test("selectedIds listing removed nodes does not crash, and they are selected again when back in data", () => {
    const selected: NodeId[] = [idOf("Fruits"), idOf("Tea")];
    const onSelect = jest.fn();
    const expanded = [idOf("Drinks")];
    const common = {
      multiSelect: true,
      propagateSelect: true,
      propagateSelectUpwards: true,
      expandedIds: expanded,
      onSelect,
      onNodeSelect: jest.fn(),
    };
    const { rerender } = render(
      <Tree data={fullData} selectedIds={selected} {...common} />
    );
    const isSelected = (name: string) =>
      screen.getByText(name).closest("[role=treeitem]");
    expect(isSelected("Fruits")).toHaveAttribute("aria-selected", "true");
    expect(isSelected("Tea")).toHaveAttribute("aria-selected", "true");

    rerender(<Tree data={filteredData} selectedIds={selected} {...common} />);
    expect(screen.queryByText("Fruits")).toBeNull();
    expect(isSelected("Tea")).toHaveAttribute("aria-selected", "true");

    rerender(<Tree data={fullData} selectedIds={selected} {...common} />);
    expect(isSelected("Fruits")).toHaveAttribute("aria-selected", "true");
    expect(isSelected("Tea")).toHaveAttribute("aria-selected", "true");

    const reportedIds = onSelect.mock.calls.map((call) => call[0].element?.id);
    expect(reportedIds).not.toContain(undefined);
  });

  test("keyboard navigation and ARIA state still work with an unknown selected id", () => {
    const { container } = render(
      <Tree data={fullData} selectedIds={[MISSING]} />
    );
    const items = container.querySelectorAll("[role=treeitem]");
    expect(items[0]).toHaveAttribute("tabindex", "0");
    (items[0] as HTMLElement).focus();
    fireEvent.keyDown(items[0], { key: "ArrowDown" });
    expect(items[1]).toHaveFocus();
    expect(items[1]).toHaveAttribute("tabindex", "0");
    expect(items[0]).toHaveAttribute("tabindex", "-1");
    fireEvent.keyDown(items[1], { key: "ArrowRight" });
    expect(items[1]).toHaveAttribute("aria-expanded", "true");
    expect(items[1]).toHaveAttribute("aria-level", "1");
    expect(items[1]).toHaveAttribute("aria-posinset", "2");
    expect(items[1]).toHaveAttribute("aria-setsize", "3");
  });

  test("tree with a stale controlled id has no axe violations", async () => {
    const { container } = render(
      <Tree
        data={fullData}
        multiSelect
        expandedIds={[MISSING, idOf("Fruits")]}
        selectedIds={[MISSING, idOf("Avocados")]}
      />
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  test("ids that are not in data yet are applied once the data arrives", () => {
    const expanded = [idOf("Fruits")];
    const selected = [idOf("Avocados")];
    const { rerender } = render(
      <Tree
        data={flattenTree({ name: "", children: [drinks] })}
        multiSelect
        expandedIds={expanded}
        selectedIds={selected}
      />
    );
    rerender(
      <Tree
        data={fullData}
        multiSelect
        expandedIds={expanded}
        selectedIds={selected}
      />
    );
    expect(
      screen.getByText("Fruits").closest("[role=treeitem]")
    ).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Avocados")).toHaveAttribute(
      "aria-selected",
      "true"
    );
  });
});
