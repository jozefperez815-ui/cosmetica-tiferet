/**
 * ========================================================
 * useCategories - Hook para gestión de categorías y productos
 * ========================================================
 * 
 * Maneja: carga, CRUD, reordenamiento, y toggle de visibilidad.
 * Conectado a: src/services/database.js → Adaptador activo
 * 
 * ✅ PROTECCIÓN: Guards contra bucles infinitos de fetch.
 * 🔄 MIGRACIÓN A SUPABASE: No requiere cambios.
 * ========================================================
 */

import React, { useEffect, useCallback, useRef } from 'react';
import db from '../services/database';

export default function useCategories() {
  const [categories, setCategories] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(null);

  // Guard: evita doble fetch por StrictMode y re-renders
  const isFetching = useRef(false);

  /**
   * Carga todas las categorías con sus productos desde la DB.
   * Protegido contra ejecuciones concurrentes.
   */
  const fetchCategories = useCallback(async () => {
    // Evitar fetch concurrente (StrictMode ejecuta effects 2 veces)
    if (isFetching.current) return;
    isFetching.current = true;

    try {
      setLoading(true);
      setError(null);
      const data = await db.categories.getAll();
      setCategories(data);
    } catch (err) {
      setError(err.message);
      console.error('Error cargando categorías:', err.message);
    } finally {
      setLoading(false);
      isFetching.current = false;
    }
  }, []);

  // Cargar al montar el componente (una sola vez)
  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  /**
   * Alterna la visibilidad de un producto.
   * Actualiza el estado local optimistamente y sincroniza con DB.
   * ⚠️ En caso de error, revierte localmente SIN re-fetch automático.
   */
  const toggleProductVisibility = useCallback(async (productId) => {
    // Guardar estado previo para revertir
    const prevCategories = categories;

    // Actualización optimista (UI responde al instante)
    setCategories((prev) =>
      prev.map((cat) => ({
        ...cat,
        products: cat.products.map((p) =>
          p.id === productId ? { ...p, visible: !p.visible } : p
        ),
      }))
    );

    try {
      await db.products.toggleVisibility(productId);
    } catch (err) {
      console.error('Error toggle visibilidad:', err.message);
      // Revertir al estado anterior en vez de re-fetch
      setCategories(prevCategories);
    }
  }, [categories]);

  /**
   * Reordena productos dentro de una categoría.
   */
  const reorderProducts = useCallback(async (categoryId, fromIndex, toIndex) => {
    const prevCategories = categories;

    setCategories((prev) =>
      prev.map((cat) => {
        if (cat.id !== categoryId) return cat;
        const newProducts = [...cat.products];
        const [moved] = newProducts.splice(fromIndex, 1);
        newProducts.splice(toIndex, 0, moved);
        return { ...cat, products: newProducts };
      })
    );

    try {
      const cat = categories.find((c) => c.id === categoryId);
      if (cat) {
        const newProducts = [...cat.products];
        const [moved] = newProducts.splice(fromIndex, 1);
        newProducts.splice(toIndex, 0, moved);
        await db.products.reorder(newProducts.map((p) => p.id));
      }
    } catch (err) {
      console.error('Error reordenando productos:', err.message);
      setCategories(prevCategories);
    }
  }, [categories]);

  /**
   * Reordena categorías por drag & drop.
   */
  const reorderCategories = useCallback(async (fromIndex, toIndex) => {
    const prevCategories = categories;

    setCategories((prev) => {
      const newCats = [...prev];
      const [moved] = newCats.splice(fromIndex, 1);
      newCats.splice(toIndex, 0, moved);
      return newCats;
    });

    try {
      const newCats = [...categories];
      const [moved] = newCats.splice(fromIndex, 1);
      newCats.splice(toIndex, 0, moved);
      await db.categories.reorder(newCats.map((c) => c.id));
    } catch (err) {
      console.error('Error reordenando categorías:', err.message);
      setCategories(prevCategories);
    }
  }, [categories]);

  /**
   * Actualiza el nombre de una categoría.
   */
  const updateCategoryName = useCallback(async (categoryId, name) => {
    const prevCategories = categories;

    setCategories((prev) =>
      prev.map((cat) => cat.id === categoryId ? { ...cat, name } : cat)
    );

    try {
      await db.categories.update(categoryId, { name });
    } catch (err) {
      console.error('Error actualizando categoría:', err.message);
      setCategories(prevCategories);
    }
  }, [categories]);

  /**
   * Crea una nueva categoría.
   */
  const createCategory = useCallback(async (name = 'Nueva Categoría') => {
    try {
      const position = categories.length;
      await db.categories.create({ name, position });
      await fetchCategories();
    } catch (err) {
      console.error('Error creando categoría:', err.message);
      throw err;
    }
  }, [categories, fetchCategories]);

  /**
   * Crea un producto nuevo en una categoría.
   */
  const createProduct = useCallback(async (productData) => {
    try {
      const created = await db.products.create(productData);
      // Refetch para mantener datos sincronizados
      await fetchCategories();
      return created;
    } catch (err) {
      console.error('Error creando producto:', err.message);
      throw err;
    }
  }, [fetchCategories]);

  /**
   * Actualiza un producto existente.
   */
  const updateProduct = useCallback(async (productId, data) => {
    try {
      const updated = await db.products.update(productId, data);
      await fetchCategories();
      return updated;
    } catch (err) {
      console.error('Error actualizando producto:', err.message);
      throw err;
    }
  }, [fetchCategories]);

  /**
   * Elimina un producto.
   */
  const deleteProduct = useCallback(async (productId) => {
    try {
      await db.products.delete(productId);
      await fetchCategories();
    } catch (err) {
      console.error('Error eliminando producto:', err.message);
      throw err;
    }
  }, [fetchCategories]);

  /**
   * Alterna la visibilidad de una categoría completa.
   */
  const toggleCategoryVisibility = useCallback(async (categoryId) => {
    const prevCategories = categories;

    setCategories((prev) =>
      prev.map((cat) =>
        cat.id === categoryId ? { ...cat, visible: !cat.visible } : cat
      )
    );

    try {
      const cat = categories.find((c) => c.id === categoryId);
      if (cat) {
        // En una migración futura, backend debería tener 'toggle-visibility' para categorías.
        // Simulamos alternando enviando el update explícito.
        await db.categories.update(categoryId, { visible: !cat.visible });
      }
    } catch (err) {
      console.error('Error toggle visibilidad de categoría:', err.message);
      setCategories(prevCategories);
    }
  }, [categories]);

  /**
   * Duplica una categoría y todos sus productos.
   */
  const duplicateCategory = useCallback(async (categoryId) => {
    try {
      const catToDuplicate = categories.find((c) => c.id === categoryId);
      if (!catToDuplicate) return;
      
      const newCategory = await db.categories.create({
        ...catToDuplicate,
        name: catToDuplicate.name + ' (Copia)',
        id: undefined,
      });

      // Duplicar cada producto asociado
      if (catToDuplicate.products && catToDuplicate.products.length > 0) {
        const promises = catToDuplicate.products.map(p => 
          db.products.create({
            ...p,
            category_id: newCategory.id,
            id: undefined,
            name: p.name + ' (Copia)',
          })
        );
        await Promise.all(promises);
      }

      await fetchCategories();
    } catch (err) {
      console.error('Error duplicando categoría:', err.message);
      throw err;
    }
  }, [categories, fetchCategories]);

  /**
   * Elimina una categoría entera y sus productos.
   */
  const deleteCategory = useCallback(async (categoryId) => {
    try {
      await db.categories.delete(categoryId);
      await fetchCategories();
    } catch (err) {
      console.error('Error eliminando categoría:', err.message);
      throw err;
    }
  }, [fetchCategories]);

  return {
    categories,
    loading,
    error,
    fetchCategories,
    toggleProductVisibility,
    reorderProducts,
    reorderCategories,
    updateCategoryName,
    createCategory,
    createProduct,
    updateProduct,
    deleteProduct,
    toggleCategoryVisibility,
    duplicateCategory,
    deleteCategory,
  };
}
