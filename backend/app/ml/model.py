from sklearn.ensemble import RandomForestRegressor
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler


def build_crowd_estimator() -> Pipeline:
    """Create an unfitted estimator; training data and model persistence are not included."""
    return Pipeline(
        steps=[
            ("scale", StandardScaler()),
            ("regressor", RandomForestRegressor(random_state=42)),
        ]
    )
