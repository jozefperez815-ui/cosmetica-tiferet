-- Schema for Product to Modifier Category Relationship

CREATE TABLE IF NOT EXISTS public.product_modifier_categories (
    product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES public.modifier_categories(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    PRIMARY KEY (product_id, category_id)
);

-- Enable RLS
ALTER TABLE public.product_modifier_categories ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Enable read access for public product_modifier_categories"
    ON public.product_modifier_categories FOR SELECT
    USING (true);

CREATE POLICY "Enable insert for authenticated users (product modifiers)"
    ON public.product_modifier_categories FOR INSERT
    WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Enable update for authenticated users (product modifiers)"
    ON public.product_modifier_categories FOR UPDATE
    USING (auth.role() = 'authenticated');

CREATE POLICY "Enable delete for authenticated users (product modifiers)"
    ON public.product_modifier_categories FOR DELETE
    USING (auth.role() = 'authenticated');
