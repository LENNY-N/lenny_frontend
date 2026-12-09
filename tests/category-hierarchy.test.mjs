import test from "node:test";
import assert from "node:assert/strict";
import { categoryHierarchy } from "../src/utils/categoryHierarchy.js";

const root = { id: "plumbing", parentId: null, name: { en: "Plumbing", am: "የቧንቧ ሥራ" }, active: true };
const child = { id: "leaks", parentId: root.id, name: { en: "Leak repair", am: "ጥገና" }, active: false };

test("flat admin data groups active and inactive children under their parent", () => {
  const input = [child, root];
  const before = structuredClone(input);
  const tree = categoryHierarchy(input);
  assert.equal(tree.length, 1);
  assert.equal(tree[0].id, root.id);
  assert.equal(tree[0].subcategories[0].id, child.id);
  assert.equal(tree[0].subcategories[0].active, false);
  assert.deepEqual(input, before);
});

test("nested mobile catalog and mixed responses retain children without duplication", () => {
  const nested = { ...root, subcategories: [{ ...child, parentId: undefined }] };
  assert.equal(categoryHierarchy([nested])[0].subcategories[0].parentId, root.id);
  assert.equal(categoryHierarchy([nested, child])[0].subcategories.length, 1);
  assert.deepEqual(categoryHierarchy([]), []);
});

test("invalid parent links fail visibly instead of presenting a child as a category", () => {
  assert.throws(() => categoryHierarchy([child]), /Invalid category hierarchy/);
  assert.throws(() => categoryHierarchy([root, child, { ...child, id: "third", parentId: child.id }]), /Invalid category hierarchy/);
});
