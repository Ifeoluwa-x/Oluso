import json
import os
import sys

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
results = os.path.join(root, "results")
out = os.path.join(results, "figures")
os.makedirs(out, exist_ok=True)

plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10, "axes.spines.top": False, "axes.spines.right": False})
green, grey, amber = "#0f5132", "#9ca3af", "#b45309"


def load(name):
    path = os.path.join(results, name)
    return json.load(open(path)) if os.path.exists(path) else None


def save(fig, name):
    fig.tight_layout()
    fig.savefig(os.path.join(out, name), dpi=200)
    plt.close(fig)
    print("wrote", name)


def errors(metric):
    est = metric["estimate"]
    return est, [[max(0, est - metric["low"])], [max(0, metric["high"] - est)]]


test = load("test.json")
dev = load("dev.json")
val = load("val.json")
ablation = load("ablation.json")
readability = load("readability.json")

if test:
    checks = list(test["perCheck"].keys())
    fig, ax = plt.subplots(figsize=(10, 4.2))
    width = 0.38
    for offset, key, colour, label in [(-width / 2, "precision", green, "Precision"), (width / 2, "recall", grey, "Recall")]:
        values, lows, highs = [], [], []
        for check in checks:
            m = test["perCheck"][check][key]
            est = m["estimate"] if m["estimate"] == m["estimate"] else 0
            values.append(est)
            lows.append(max(0, est - (m["low"] if m["low"] == m["low"] else est)))
            highs.append(max(0, (m["high"] if m["high"] == m["high"] else est) - est))
        ax.bar([i + offset for i in range(len(checks))], values, width, color=colour, label=label, yerr=[lows, highs], capsize=2, error_kw={"elinewidth": 0.8})
    ax.set_xticks(range(len(checks)))
    ax.set_xticklabels(checks)
    ax.set_ylim(0, 1.05)
    ax.set_ylabel("Proportion (95% Wilson interval)")
    ax.legend(frameon=False, loc="upper center", bbox_to_anchor=(0.5, 1.14), ncol=3)
    save(fig, "figure-5-1-per-check-precision-recall-test.png")

runs = [(name, run) for name, run in [("Development", dev), ("Validation", val), ("Test", test)] if run]
if runs:
    fig, ax = plt.subplots(figsize=(7, 3.8))
    metrics = ["precision", "recall", "f1"]
    width = 0.25
    colours = [grey, amber, green]
    for i, (name, run) in enumerate(runs):
        xs, ys, lo, hi = [], [], [], []
        for j, metric in enumerate(metrics):
            est, err = errors(run["overall"][metric])
            xs.append(j + (i - (len(runs) - 1) / 2) * width)
            ys.append(est)
            lo.append(err[0][0])
            hi.append(err[1][0])
        ax.bar(xs, ys, width, label=name, color=colours[i % 3], yerr=[lo, hi], capsize=3)
    ax.set_xticks(range(3))
    ax.set_xticklabels(["Precision", "Recall", "F1"])
    ax.set_ylim(0, 1.05)
    ax.set_ylabel("Score (95% interval)")
    ax.legend(frameon=False, loc="upper center", bbox_to_anchor=(0.5, 1.14), ncol=3)
    save(fig, "figure-5-2-overall-scores-by-split.png")

if test and ablation:
    fig, ax = plt.subplots(figsize=(6, 3.6))
    labels = ["Full catalogue", "Without C14"]
    values = [test["overall"]["recall"]["estimate"], ablation["overall"]["recall"]["estimate"]]
    errs = [errors(test["overall"]["recall"])[1], errors(ablation["overall"]["recall"])[1]]
    ax.bar(labels, values, color=[green, grey], yerr=[[e[0][0] for e in errs], [e[1][0] for e in errs]], capsize=4, width=0.5)
    for i, v in enumerate(values):
        ax.text(i, v + 0.03, f"{v * 100:.1f}%", ha="center")
    ax.set_ylim(0, 1.1)
    ax.set_ylabel("Recall on the test split")
    save(fig, "figure-5-3-ablation-two-account-test.png")

if test:
    times = list(test["timing"]["perApp"].values())
    fig, ax = plt.subplots(figsize=(6, 3.4))
    ax.hist(times, bins=12, color=green)
    ax.axvline(test["timing"]["medianSeconds"], color=amber, linestyle="--", label=f"Median {test['timing']['medianSeconds']:.1f} s")
    ax.set_xlabel("Scan time per app (seconds)")
    ax.set_ylabel("Apps")
    ax.legend(frameon=False)
    save(fig, "figure-5-4-scan-time-distribution.png")

if readability:
    fig, ax = plt.subplots(figsize=(9, 3.6))
    ids = [c["id"] for c in readability["perCheck"]]
    scores = [c["combined"] for c in readability["perCheck"]]
    ax.bar(ids, scores, color=[green if s >= readability["target"] else amber for s in scores])
    ax.axhline(readability["target"], color=grey, linestyle="--", label=f"Target {readability['target']}")
    ax.set_ylabel("Flesch Reading Ease")
    ax.legend(frameon=False, loc="upper center", bbox_to_anchor=(0.5, 1.14), ncol=3)
    save(fig, "figure-5-5-readability-by-check.png")

if not any([test, dev, val, readability]):
    sys.exit("No results yet. Run the evaluation first.")
