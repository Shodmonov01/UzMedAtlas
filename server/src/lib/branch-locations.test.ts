import { afterEach, describe, expect, it } from "vitest";
import { setBranchLocations, withBranchLocations } from "./branch-locations";

afterEach(() => setBranchLocations(null));

describe("withBranchLocations", () => {
  it("fills a missing point of a known branch at any depth", () => {
    setBranchLocations({ b1: { lat: 41.34, lng: 69.2 } });
    const payload = { slug: "c", lat: null, lng: null, branches: [{ id: "b1", lat: null, lng: null }, { id: "b2", lat: null, lng: null }] };
    withBranchLocations(payload);
    expect(payload.branches[0]).toMatchObject({ lat: 41.34, lng: 69.2 });
    expect(payload.branches[1]).toMatchObject({ lat: null, lng: null });
    expect(payload.lat).toBeNull();
  });

  it("keeps a point the clinic set itself", () => {
    setBranchLocations({ b1: { lat: 41.34, lng: 69.2 } });
    const branch = { id: "b1", lat: 40.1, lng: 70.1 };
    withBranchLocations({ items: [branch] });
    expect(branch).toMatchObject({ lat: 40.1, lng: 70.1 });
  });

  it("leaves objects without lat/lng alone", () => {
    setBranchLocations({ b1: { lat: 41.34, lng: 69.2 } });
    const service = { id: "b1", nameEn: "x" };
    withBranchLocations([service]);
    expect(service).toEqual({ id: "b1", nameEn: "x" });
  });
});
