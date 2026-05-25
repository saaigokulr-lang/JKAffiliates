# Section And Category Model

The admin uses two levels:

- Sections: top-level navbar items managed in the navbar customization area.
- Categories: sub-items that belong to a section.

Rules:

- Sections live in `navbar_items`.
- Categories live in `categories`.
- Category membership is encoded in `categories.slug` as `sectionkey--categoryslug`.
- Products store `category_id` and use the linked category to determine the section.
- The product form should choose a section first, then a category inside that section.
- The public navbar should render sections first and then show the selected section's categories in a secondary row.
- Bulk upload rows should use `section_name` plus `category_name`.
- If a category name is misspelled, it should stay a category, not become a new section.
- Accessories spelling variants are normalized to a single Accessories category label.

Behavior notes:

- Legacy rows without a section-prefixed slug will still render through fallback text matching.
- Existing categories can remain unassigned if they have not been linked to a section yet.
- New category creation should store the section in the slug prefix so the category stays under the selected section.
