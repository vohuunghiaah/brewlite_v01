import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import MenuScreen, { getStockBadgeInfo, type Product } from "../src/components/MenuScreen";

const latte = { id: 1, name: "Latte", description: "Espresso", price: 45000, isAvailable: true, stock: 12 };
const pastry = { ...latte, id: 2, name: "Bánh sừng bò", stock: 6 };
const paused = { ...latte, id: 3, name: "Trà đào", isAvailable: false };
const unknown = { ...latte, id: 4, name: "Cacao", stock: undefined };

function props(products: Product[]) {
  return { products, loading:false, onRetry:jest.fn(), search:"", onSearchChange:jest.fn(),
    selectedCategory:"Tất cả", onCategoryChange:jest.fn(), onOpenProduct:jest.fn(), onQuickAdd:jest.fn() };
}

it("shows the right serving unit without implying a size or stock for unknown quantities", () => {
  expect(getStockBadgeInfo(latte).text).toBe("Còn 12 ly");
  expect(getStockBadgeInfo(pastry).text).toBe("Sắp hết · Còn 6 cái");
  expect(getStockBadgeInfo({...latte, name:"Nước suối"}).text).toBe("Còn 12 chai");
  expect(getStockBadgeInfo({...latte,stock:Infinity}).text).toBe("Chưa rõ tồn kho");
});

it("hides unavailable and unknown stock and updates the visible list when capacity changes", () => {
  const menu = props([latte, pastry, paused, unknown]);
  const {rerender} = render(<MenuScreen {...menu} />);
  const toggle = screen.getByRole("checkbox", {name:"Chỉ món còn bán"});
  fireEvent.click(toggle);
  expect(screen.getByRole("status")).toHaveTextContent("2 món");
  expect(screen.queryByText(paused.name)).not.toBeInTheDocument();
  expect(screen.queryByText(unknown.name)).not.toBeInTheDocument();
  rerender(<MenuScreen {...menu} products={[{...latte,stock:0}, paused, unknown]} />);
  expect(screen.getByRole("status")).toHaveTextContent("0 món");
  fireEvent.click(screen.getByRole("button",{name:"Xóa bộ lọc tìm kiếm"}));
  expect(toggle).not.toBeChecked();
  expect(menu.onSearchChange).toHaveBeenCalledWith("");
  expect(menu.onCategoryChange).toHaveBeenCalledWith("Tất cả");
  expect(screen.getByRole("status")).toHaveTextContent("3 món");
});
