import "@testing-library/jest-dom/extend-expect";
import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import TreeView, { flattenTree, ITreeViewProps } from "..";

const pendingData = flattenTree({
  name: "",
  children: [
    { id: "folder", name: "Folder", isBranch: true },
    { id: "other", name: "Other" },
  ],
});
const loadedData = flattenTree({
  name: "",
  children: [
    {
      id: "folder",
      name: "Folder",
      isBranch: true,
      children: [{ id: "child", name: "Child" }],
    },
    { id: "other", name: "Other" },
  ],
});

const Tree = (props: Partial<ITreeViewProps>) => (
  <TreeView
    data={pendingData}
    aria-label="Files"
    defaultSelectedIds={["other"]}
    nodeRenderer={({ element, getNodeProps }) => (
      <div {...getNodeProps()}>{element.name}</div>
    )}
    {...props}
  />
);

const folder = () =>
  screen.getByText("Folder").closest("[role=treeitem]") as HTMLElement;
const other = () => screen.getByRole("treeitem", { name: "Other" });

describe("keyboard navigation of asynchronously loaded branches", () => {
  test("keeps focus on an expanded empty branch until children arrive", () => {
    const onLoadData = jest.fn(() => Promise.resolve());
    const { rerender } = render(<Tree onLoadData={onLoadData} />);
    folder().focus();
    fireEvent.keyDown(folder(), { key: "ArrowRight" });
    expect(folder()).toHaveAttribute("aria-expanded", "true");
    expect(folder()).toHaveFocus();
    expect(onLoadData).toHaveBeenCalled();

    fireEvent.keyDown(folder(), { key: "ArrowRight" });
    expect(folder()).toHaveFocus();
    expect(folder()).toHaveAttribute("tabindex", "0");
    expect(other()).toHaveAttribute("aria-selected", "true");

    rerender(<Tree data={loadedData} onLoadData={onLoadData} />);
    fireEvent.keyDown(folder(), { key: "ArrowRight" });
    const child = screen.getByRole("treeitem", { name: "Child" });
    expect(child).toHaveFocus();
    expect(child).toHaveAttribute("tabindex", "0");
    expect(folder()).toHaveAttribute("tabindex", "-1");
    expect(other()).toHaveAttribute("aria-selected", "true");
  });

  test("preserves keyboard navigation when a controlled branch has no children", () => {
    render(<Tree expandedIds={["folder"]} />);
    folder().focus();
    fireEvent.keyDown(folder(), { key: "ArrowRight" });
    expect(folder()).toHaveAttribute("tabindex", "0");
    fireEvent.keyDown(folder(), { key: "ArrowDown" });
    expect(other()).toHaveFocus();
    expect(other()).toHaveAttribute("tabindex", "0");
    fireEvent.keyDown(other(), { key: "ArrowUp" });
    expect(folder()).toHaveFocus();
    fireEvent.keyDown(folder(), { key: "ArrowLeft" });
    expect(folder()).toHaveAttribute("aria-expanded", "false");
    expect(folder()).toHaveAttribute("tabindex", "0");
  });
});
