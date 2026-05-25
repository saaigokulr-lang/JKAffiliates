# Landing Page Flow Spec

This document captures the requested first-visit landing page flow before any implementation work.

## Goal

- First visit lands on a scrolling landing page with women/men entry states.
- Login happens from that landing page.
- After login, the visitor is taken to the existing shopping experience.

## Visual Reference Direction

- Use the attached sample as the motion and structure reference.
- Keep the overall palette in purple, white, and soft neutral gradients.
- Use a premium editorial feel, not a generic ecommerce hero.
- Keep the logo at the top and the page mostly image-first.
- The first screen should feel like a full-bleed lookbook, not a product grid.
- Use the provided skeleton image as the source for the rest of the scrollable page layout.
- Do not invent extra marketing sections, cards, or unrelated content beyond the skeleton.

## Entry States

- Women landing state.
- Men landing state.
- Each state should have the same interaction model, but different source imagery and text.
- The visitor should be able to switch between women and men from the top selector once they start scrolling.
- Before any scroll interaction, only the image, logo, and top state selector should be visible.

## Motion / Interaction Rules

- Large words should appear over the hero image with slow, progressive transparency.
- Words should reveal naturally as the user scrolls.
- Hover or touch near a word area should reveal the text within a radius.
- The text effect should feel like it is emerging from behind the image.
- The interaction should work on desktop and mobile.

## Content Structure

- Top row: logo on the left, minimal controls on the right.
- Hero: one full-scale women image or one full-scale men image.
- Scroll text: large category/brand words layered over the image.
- Selector: a simple women | men switch at the top once scroll begins.
- Secondary state: when women is selected, show the women-specific scroll sequence; when men is selected, show the men-specific scroll sequence.
- The rest of the page should follow the same skeleton structure shown in the sample, with the interactive text and imagery being the main content.

## Behavior

- On first visit, the landing page should be the first visible page.
- After login, the user should go to the existing shopping page.
- The shop button must continue to lead into the current public shop experience.
- Do not make the landing page depend on the storefront grid layout.

## Current App Routes

- `/` is the public storefront experience.
- `/shop` is the gated shop route and currently redirects to `/login?next=/shop`.
- `/login` sets the access cookie and redirects to the `next` path.

## Requested Flow

- First visit: show the landing page.
- Login action: lead into the existing shopping page.
- Shop button: should open the current public shopping page.

## Proposed Route Split

- Landing page should become the first public entry surface.
- The current shopping experience should remain available after login.
- If the route split is changed, keep the existing shop route working and redirect login into it.

## Notes

- The landing page should use the purple-and-white visual direction from the provided reference.
- The landing page should be built as a separate frontend surface, not by overloading the storefront grid page.
- The women/men scroll interaction should be defined before implementation.
- The exact hero section should follow the sample image and the attached women/men art assets.
- Keep the interaction deterministic so the same scroll position shows the same word progression.

## Files To Touch Later

- `app/page.tsx` or a new landing route if the storefront needs to move.
- `app/login/page.tsx` for the post-login redirect target.
- `app/shop/page.tsx` if the gated shopping page remains separate.
- `components/` for the scrolling hero and interactive text effects.
- `public/` or the asset pipeline for the landing images and logo.

## Implementation Constraint

- Do not break the current shopping page while adding the landing page.
- Keep the landing page spec separate until the hero sample is provided.
- The implementation should not change the current shop data model.
- Do not build additional UI sections on your own beyond what the prompt and skeleton show.