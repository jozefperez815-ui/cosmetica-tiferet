/**
 * ========================================================
 * MenuPage - Página del Menú (productos y categorías)
 * ========================================================
 * 
 * Extraído de App.jsx para funcionar como ruta independiente.
 * ========================================================
 */

import { useState, useRef } from 'react';
import BusinessProfile from '../components/BusinessProfile/BusinessProfile';
import CategoryTabs from '../components/CategoryTabs/CategoryTabs';
import CategoryRow from '../components/CategoryRow/CategoryRow';
import ProductDrawer from '../components/ProductDrawer/ProductDrawer';
import useCategories from '../hooks/useCategories';

export default function MenuPage() {
  const {
    categories,
    loading: categoriesLoading,
    toggleProductVisibility,
    reorderProducts,
    reorderCategories,
    fetchCategories,
    toggleCategoryVisibility,
    duplicateCategory,
    deleteCategory,
    createCategory,
    updateCategoryName,
    deleteProduct,
  } = useCategories();

  const [activeTab, setActiveTab] = useState('');
  const dragItem = useRef(null);
  const dragOverItem = useRef(null);

  // Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [editingCategoryId, setEditingCategoryId] = useState(null);

  const handleTabChange = (id) => {
    setActiveTab(id);
    const el = document.getElementById(`category-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCategoryDragStart = (index) => (e) => {
    dragItem.current = index;
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleCategoryDragOver = (index) => (e) => {
    e.preventDefault();
    dragOverItem.current = index;
  };

  const handleCategoryDrop = () => {
    if (
      dragItem.current !== null &&
      dragOverItem.current !== null &&
      dragItem.current !== dragOverItem.current
    ) {
      reorderCategories(dragItem.current, dragOverItem.current);
    }
    dragItem.current = null;
    dragOverItem.current = null;
  };

  // Drawer handlers
  const openCreateDrawer = (categoryId) => {
    setEditingProduct(null);
    setEditingCategoryId(categoryId);
    setDrawerOpen(true);
  };

  const openEditDrawer = (product, categoryId) => {
    setEditingProduct(product);
    setEditingCategoryId(categoryId);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditingProduct(null);
    setEditingCategoryId(null);
  };

  const handleProductSaved = () => {
    fetchCategories();
  };

  const handleProductDeleted = () => {
    fetchCategories();
  };

  return (
    <>
      <BusinessProfile />
      {categoriesLoading ? (
        <div className="app__loading">Cargando menú...</div>
      ) : (
        <>
          <CategoryTabs
            categories={categories}
            activeTab={activeTab || categories[0]?.id || ''}
            onTabChange={handleTabChange}
            onCreateCategory={createCategory}
          />
          <div className="app__content">
            {categories.map((category, index) => (
              <CategoryRow
                key={category.id}
                category={category}
                onUpdateName={updateCategoryName}
                onToggleProductVisibility={toggleProductVisibility}
                onReorderProducts={reorderProducts}
                onDragStart={handleCategoryDragStart(index)}
                onDragOver={handleCategoryDragOver(index)}
                onDrop={handleCategoryDrop}
                onAddProduct={() => openCreateDrawer(category.id)}
                onEditProduct={(product) => openEditDrawer(product, category.id)}
                onToggleVisibility={() => toggleCategoryVisibility(category.id)}
                onDuplicate={() => duplicateCategory(category.id)}
                onDelete={() => deleteCategory(category.id)}
                onDeleteProduct={deleteProduct}
              />
            ))}
          </div>
        </>
      )}

      <ProductDrawer
        isOpen={drawerOpen}
        onClose={closeDrawer}
        product={editingProduct}
        categoryId={editingCategoryId}
        onSaved={handleProductSaved}
        onDeleted={handleProductDeleted}
      />
    </>
  );
}
