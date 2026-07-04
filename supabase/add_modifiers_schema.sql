-- Schema for Product Modifiers

-- 1. Create modifier_categories table
CREATE TABLE IF NOT EXISTS public.modifier_categories (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    store_id TEXT NOT NULL,
    name TEXT NOT NULL,
    is_required BOOLEAN DEFAULT false,
    selection_type TEXT DEFAULT 'single' CHECK (selection_type IN ('single', 'multiple')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Create modifier_items table
CREATE TABLE IF NOT EXISTS public.modifier_items (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    category_id UUID NOT NULL REFERENCES public.modifier_categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    price NUMERIC(10, 2) DEFAULT 0.00,
    is_visible BOOLEAN DEFAULT true,
    position INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Add RLS Policies

-- Enable RLS
ALTER TABLE public.modifier_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modifier_items ENABLE ROW LEVEL SECURITY;

-- Policies for modifier_categories
CREATE POLICY "Enable read access for public modifier_categories"
    ON public.modifier_categories FOR SELECT
    USING (true);

CREATE POLICY "Enable insert for authenticated users (categories)"
    ON public.modifier_categories FOR INSERT
    WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Enable update for authenticated users (categories)"
    ON public.modifier_categories FOR UPDATE
    USING (auth.role() = 'authenticated');

CREATE POLICY "Enable delete for authenticated users (categories)"
    ON public.modifier_categories FOR DELETE
    USING (auth.role() = 'authenticated');

-- Policies for modifier_items
CREATE POLICY "Enable read access for public modifier_items"
    ON public.modifier_items FOR SELECT
    USING (true);

CREATE POLICY "Enable insert for authenticated users (items)"
    ON public.modifier_items FOR INSERT
    WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Enable update for authenticated users (items)"
    ON public.modifier_items FOR UPDATE
    USING (auth.role() = 'authenticated');

CREATE POLICY "Enable delete for authenticated users (items)"
    ON public.modifier_items FOR DELETE
    USING (auth.role() = 'authenticated');
