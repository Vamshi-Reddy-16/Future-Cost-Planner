"""Register selected and baseline forecast artifacts and choose a champion by RMSE."""
import argparse
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from services.data_loader import load_asset_series
from services.evaluation import evaluate_time_series_models
from services.mlops import register_evaluation

parser = argparse.ArgumentParser()
parser.add_argument('--asset', choices=('flat', 'car'), required=True)
parser.add_argument('--output', type=Path, required=True)
args = parser.parse_args()
observations, metadata, sample = load_asset_series(args.asset, 'data')
report = evaluate_time_series_models(observations)
report.update({'asset': args.asset, 'source_sha256': metadata.get('provenance', {}).get('integrity_sha256'), 'is_sample_mode': sample})
selected = report['selected_model']
baseline = report['baseline_model']
selected_report = {**report, 'selected_model': selected}
challenger = register_evaluation({**report, 'selected_model': baseline}, args.asset, 'challenger')
champion = register_evaluation(selected_report, args.asset, 'champion')
winner = selected['name'] if float(selected.get('rmse', float('inf'))) <= float(baseline.get('rmse', float('inf'))) else baseline['name']
try:
    import mlflow
    from mlflow.tracking import MlflowClient
    client = MlflowClient()
    model_name = f"future-cost-{args.asset}-forecast"
    versions = client.search_model_versions(f"name='{model_name}'")
    for role_result, role_name in ((challenger, 'challenger'), (champion, 'champion')):
        match = next((version for version in versions if version.run_id == role_result.get('run_id')), None)
        if match:
            client.set_model_version_tag(model_name, match.version, 'role', role_name)
            role_result['model_version'] = match.version
            client.set_registered_model_alias(model_name, role_name, match.version)
    result_alias = next((item for item in (champion, challenger) if item.get('role') == 'champion'), champion)
except Exception as error:
    result_alias = champion
    result_alias['alias_status'] = f'not_configured: {error}'
result = {'asset': args.asset, 'selection_metric': 'rmse', 'champion': winner, 'selected_model_rmse': selected.get('rmse'), 'baseline_rmse': baseline.get('rmse'), 'registered_challenger': challenger, 'registered_candidate': champion, 'reproducibility': {'source_sha256': report.get('source_sha256'), 'validation_method': report.get('validation_method'), 'sample_mode': sample}}
args.output.parent.mkdir(parents=True, exist_ok=True)
args.output.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
print(json.dumps(result, indent=2))
