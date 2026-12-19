import { openDB } from "idb";
import { useEffect, useState } from "react";
import { previewCatalog } from "./catalogIO";
import { inventory } from "./design";
import { type Part, part } from "./model";
import { download } from "./report";

const store = openDB("dronelab-library", 1, {
	upgrade(db) {
		db.createObjectStore("models", { keyPath: "id" });
	},
});
export async function saveModels(items: Part[]) {
	const db = await store,
		tx = db.transaction("models", "readwrite");
	await Promise.all([
		...items.map((v) => tx.store.add(part.parse(v))),
		tx.done,
	]);
}
export function Tools({ update }: { update: (models: Part[]) => void }) {
	const [batch, set] = useState<ReturnType<typeof previewCatalog>>();
	const [models, list] = useState<Part[]>([]);
	const [error, fail] = useState("");
	useEffect(() => {
		store
			.then((db) => db.getAll("models"))
			.then((rows) => {
				const values = rows.map((v) => part.parse(v));
				list(values);
				update(values);
			})
			.catch(() => fail("Local catalog unavailable. Check browser storage."));
	}, [update]);
	function refresh(next: Part[]) {
		list(next);
		update(next);
	}
	return (
		<details className="engineering">
			<summary>Local catalog · {models.length} models</summary>
			<p>
				Import a custom JSON array or plain CSV with header
				name,kind,mass_g,volts,amps. Empty ratings stay unknown.
			</p>
			<label>
				Preview local models
				<input
					type="file"
					accept=".csv,.json"
					onChange={async (e) => {
						const f = e.target.files?.[0];
						if (!f) return;
						set(undefined);
						fail("");
						try {
							if (f.size > 500000) throw Error("File exceeds 500 KB");
							set(
								previewCatalog(await f.text(), /\.csv$/i.test(f.name), [
									...inventory,
									...models,
								]),
							);
						} catch (err) {
							fail(String(err).slice(0, 200));
						}
					}}
				/>
			</label>
			{error && <p role="alert">{error}</p>}
			{batch && (
				<div>
					<p>
						{batch.accepted.length} valid · {batch.errors.length} rejected
					</p>
					{batch.errors.map((v) => (
						<p key={v}>{v}</p>
					))}
					{batch.accepted.map((v) => (
						<p key={v.id}>
							{v.name} · {v.kind} · {v.mass ?? "Unknown"} g
						</p>
					))}
					{!batch.errors.length && (
						<button
							type="button"
							onClick={async () => {
								try {
									await saveModels(batch.accepted);
									refresh([...models, ...batch.accepted]);
									set(undefined);
								} catch {
									fail(
										"Catalog transaction failed. Check for duplicates or a full disk.",
									);
								}
							}}
						>
							Import models
						</button>
					)}
				</div>
			)}
			{models.length > 0 && (
				<button
					type="button"
					onClick={() =>
						download("custom.json", JSON.stringify(models), "application/json")
					}
				>
					Export custom models
				</button>
			)}
			{models.map((v) => (
				<section key={v.id}>
					{v.name}
					<button
						type="button"
						onClick={async () => {
							if (
								!confirm(
									"Remove local definition? Installed copies are retained.",
								)
							)
								return;
							try {
								await (await store).delete("models", v.id);
								refresh(models.filter((c) => c !== v));
							} catch {
								fail("Could not remove model.");
							}
						}}
					>
						Delete model
					</button>
				</section>
			))}
		</details>
	);
}
