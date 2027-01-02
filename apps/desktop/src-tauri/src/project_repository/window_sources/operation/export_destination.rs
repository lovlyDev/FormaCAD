use super::FolderOperation;
use crate::{
    core::{AppError, Result},
    project_repository::location::LocationIdentity,
};
use std::{
    fs, io,
    path::{Path, PathBuf},
};

pub(crate) struct FolderExportDestination {
    path: PathBuf,
    parent: LocationIdentity,
    error: &'static str,
}

impl FolderOperation {
    pub(crate) fn bundle_destination(&self, path: PathBuf) -> Result<FolderExportDestination> {
        self.capture_destination(path, &["cadpack"], "PROJECT_BUNDLE_DESTINATION_INVALID")
    }

    pub(crate) fn step_destination(&self, path: PathBuf) -> Result<FolderExportDestination> {
        self.capture_destination(path, &["step", "stp"], "Unsafe export destination")
    }

    fn capture_destination(
        &self,
        path: PathBuf,
        extensions: &[&str],
        error: &'static str,
    ) -> Result<FolderExportDestination> {
        let invalid = || AppError::Invalid(error.into());
        if !path.is_absolute()
            || !path
                .extension()
                .is_some_and(|ext| extensions.iter().any(|e| ext.eq_ignore_ascii_case(e)))
        {
            return Err(invalid());
        }
        let parent = path.parent().ok_or_else(invalid)?;
        let source_root = self.source.root().canonicalize()?;
        if parent.canonicalize()?.starts_with(source_root) {
            return Err(invalid());
        }
        let captured = FolderExportDestination {
            parent: LocationIdentity::capture(parent, Path::new(""))?,
            path,
            error,
        };
        captured.recheck()?;
        Ok(captured)
    }
}

impl FolderExportDestination {
    pub(crate) fn path(&self) -> &Path {
        &self.path
    }

    pub(crate) fn recheck(&self) -> Result<()> {
        let invalid = || AppError::Invalid(self.error.into());
        if !self
            .parent
            .recheck(self.path.parent().ok_or_else(invalid)?, Path::new(""))?
        {
            return Err(invalid());
        }
        match fs::symlink_metadata(&self.path) {
            Ok(metadata) if metadata.is_file() => Ok(()),
            Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
            Err(error) => Err(error.into()),
            Ok(_) => Err(invalid()),
        }
    }
}
